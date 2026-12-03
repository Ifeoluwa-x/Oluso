import { Hono } from "hono";
import { and, count, desc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { domains, scans, testAccounts, verifications } from "@oluso/db";
import { renderReportPdf } from "@oluso/reporting";
import type { AppEnv, Deps } from "../context.ts";
import { audit } from "../lib/audit.ts";
import { HttpError, readJson } from "../lib/http.ts";
import { loadReport } from "../lib/report.ts";
import { requireUser } from "../middleware.ts";
import { ownedDomain } from "./domain-routes.ts";

const account = z.object({ email: z.string().trim().email("Enter a valid email for each test account.").max(254), password: z.string().min(1).max(200) });

const newScan = z.object({
  domainId: z.string().uuid(),
  path: z.string().max(500).regex(/^\/[^\s]*$/, "The start path must begin with /.").default("/"),
  testAccounts: z.object({ a: account, b: account }).optional()
});

const active = ["queued", "running"] as const;

export function scanRoutes(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use("*", requireUser(deps));

  const targetUrl = (hostname: string, path: string) =>
    deps.config.OLUSO_TESTBED === "1" && hostname.endsWith(".oluso.test")
      ? `http://${hostname}:${deps.config.TESTBED_PORT}${path}`
      : `https://${hostname}${path}`;

  app.post("/", async (c) => {
    const user = c.get("user");
    const body = await readJson(c, newScan);
    const domain = await ownedDomain(deps, user.id, body.domainId);

    const [verified] = await deps.db
      .select()
      .from(verifications)
      .where(and(eq(verifications.domainId, domain.id), gt(verifications.verifiedAt, new Date(0))))
      .limit(1);
    if (!verified) throw new HttpError(403, "not_verified", "Verify that you own this domain before scanning it.");
    const stillOwned = await deps.verify(verified.method, domain.hostname, verified.token).catch(() => false);
    await deps.db.update(verifications).set({ lastCheckedAt: new Date() }).where(eq(verifications.id, verified.id));
    if (!stillOwned) {
      await audit(deps.db, user.id, "domain.recheck_failed", domain.hostname, { method: verified.method });
      throw new HttpError(403, "ownership_lost", `Oluso checks ownership before every scan and could not find the ${verified.method === "dns" ? "DNS record" : "verification file"}. Put it back and try again.`);
    }

    if (body.testAccounts && body.testAccounts.a.email.toLowerCase() === body.testAccounts.b.email.toLowerCase()) {
      throw new HttpError(400, "same_accounts", "Test accounts A and B must be different users.");
    }

    const userDomains = deps.db.select({ id: domains.id }).from(domains).where(eq(domains.userId, user.id));
    const [{ value: running } = { value: 0 }] = await deps.db
      .select({ value: count() })
      .from(scans)
      .where(and(inArray(scans.domainId, userDomains), inArray(scans.status, [...active])));
    if (running >= deps.config.MAX_ACTIVE_SCANS_PER_USER) throw new HttpError(429, "too_many_active", "Wait for your current scans to finish.");

    const [{ value: recent } = { value: 0 }] = await deps.db
      .select({ value: count() })
      .from(scans)
      .where(and(inArray(scans.domainId, userDomains), gt(scans.createdAt, new Date(Date.now() - 3_600_000))));
    if (recent >= deps.config.MAX_SCANS_PER_HOUR) throw new HttpError(429, "hourly_limit", "You have reached the hourly scan limit. Try again later.");

    const [busy] = await deps.db.select({ id: scans.id }).from(scans).where(and(eq(scans.domainId, domain.id), inArray(scans.status, [...active]))).limit(1);
    if (busy) throw new HttpError(409, "scan_in_progress", "A scan of this domain is already running.");

    if (body.testAccounts) {
      for (const [label, value] of [["A", body.testAccounts.a], ["B", body.testAccounts.b]] as const) {
        const sealed = deps.secretBox.seal(value.password);
        await deps.db
          .insert(testAccounts)
          .values({ domainId: domain.id, label, email: value.email, passwordEncrypted: sealed })
          .onConflictDoUpdate({ target: [testAccounts.domainId, testAccounts.label], set: { email: value.email, passwordEncrypted: sealed, deletedAt: null } });
      }
    }

    const [previous] = await deps.db
      .select({ id: scans.id })
      .from(scans)
      .where(and(eq(scans.domainId, domain.id), eq(scans.status, "completed")))
      .orderBy(desc(scans.finishedAt))
      .limit(1);

    const [scan] = await deps.db
      .insert(scans)
      .values({ domainId: domain.id, previousScanId: previous?.id ?? null, url: targetUrl(domain.hostname, body.path), useTestAccounts: Boolean(body.testAccounts), status: "queued", step: "queued" })
      .returning();
    if (!scan) throw new HttpError(500, "server_error", "Could not start the scan.");
    await audit(deps.db, user.id, "scan.requested", domain.hostname, { scanId: scan.id, testAccounts: Boolean(body.testAccounts) });
    await deps.queue.enqueue(scan.id);
    return c.json({ scan: { id: scan.id, status: scan.status, domainId: domain.id } }, 202);
  });

  app.get("/", async (c) => {
    const user = c.get("user");
    const domainId = c.req.query("domainId");
    const conditions = [eq(domains.userId, user.id)];
    if (domainId) conditions.push(eq(scans.domainId, (await ownedDomain(deps, user.id, domainId)).id));
    const rows = await deps.db
      .select({ id: scans.id, domainId: scans.domainId, hostname: domains.hostname, status: scans.status, step: scans.step, createdAt: scans.createdAt, finishedAt: scans.finishedAt })
      .from(scans)
      .innerJoin(domains, eq(domains.id, scans.domainId))
      .where(and(...conditions))
      .orderBy(desc(scans.createdAt))
      .limit(50);
    return c.json({ scans: rows });
  });

  const scanParam = (id: string) => {
    if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "not_found", "Scan not found.");
    return id;
  };

  app.get("/:id", async (c) => {
    const user = c.get("user");
    const id = scanParam(c.req.param("id"));
    const [row] = await deps.db
      .select({ scan: scans, hostname: domains.hostname })
      .from(scans)
      .innerJoin(domains, eq(domains.id, scans.domainId))
      .where(and(eq(scans.id, id), eq(domains.userId, user.id)))
      .limit(1);
    if (!row) throw new HttpError(404, "not_found", "Scan not found.");
    const { scan } = row;
    return c.json({
      scan: {
        id: scan.id,
        domainId: scan.domainId,
        hostname: row.hostname,
        url: scan.url,
        status: scan.status,
        step: scan.step,
        error: scan.error,
        useTestAccounts: scan.useTestAccounts,
        stats: scan.stats,
        blockedRequests: scan.blockedRequests,
        createdAt: scan.createdAt,
        startedAt: scan.startedAt,
        finishedAt: scan.finishedAt
      }
    });
  });

  app.get("/:id/report", async (c) => {
    const loaded = await loadReport(deps.db, scanParam(c.req.param("id")), c.get("user").id);
    if (!loaded) throw new HttpError(404, "not_found", "Scan not found.");
    if (loaded.scan.status !== "completed") throw new HttpError(409, "not_ready", "The report is ready when the scan finishes.");
    return c.json({ report: loaded.report });
  });

  app.get("/:id/report.pdf", async (c) => {
    const loaded = await loadReport(deps.db, scanParam(c.req.param("id")), c.get("user").id);
    if (!loaded) throw new HttpError(404, "not_found", "Scan not found.");
    if (loaded.scan.status !== "completed") throw new HttpError(409, "not_ready", "The report is ready when the scan finishes.");
    const pdf = await renderReportPdf(loaded.report);
    const date = loaded.report.scannedAt.slice(0, 10);
    return c.body(new Uint8Array(pdf), 200, {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="oluso-${loaded.report.domain}-${date}.pdf"`
    });
  });

  return app;
}
