import { Hono } from "hono";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { domains, scans, testAccounts, verifications, findings } from "@oluso/db";
import { createVerificationToken, dnsRecordName, DomainError, normaliseDomain, verificationFilePath } from "@oluso/scope-guard";
import type { AppEnv, Deps } from "../context.ts";
import { audit } from "../lib/audit.ts";
import { HttpError, readJson } from "../lib/http.ts";
import { requireUser } from "../middleware.ts";

export async function ownedDomain(deps: Deps, userId: string, domainId: string) {
  if (!z.string().uuid().safeParse(domainId).success) throw new HttpError(404, "not_found", "Domain not found.");
  const [domain] = await deps.db.select().from(domains).where(and(eq(domains.id, domainId), eq(domains.userId, userId))).limit(1);
  if (!domain) throw new HttpError(404, "not_found", "Domain not found.");
  return domain;
}

export function instructionsFor(hostname: string, token: string) {
  return {
    dns: { type: "TXT", name: dnsRecordName(hostname), value: token },
    file: { path: verificationFilePath, url: `https://${hostname}${verificationFilePath}`, contents: token }
  };
}

export function domainRoutes(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use("*", requireUser(deps));

  app.get("/", async (c) => {
    const user = c.get("user");
    const rows = await deps.db.select().from(domains).where(eq(domains.userId, user.id)).orderBy(desc(domains.createdAt));
    if (rows.length === 0) return c.json({ domains: [] });
    const ids = rows.map((d) => d.id);
    const verifs = await deps.db.select().from(verifications).where(inArray(verifications.domainId, ids));
    const scanRows = await deps.db.select().from(scans).where(inArray(scans.domainId, ids)).orderBy(desc(scans.createdAt));
    const latest = new Map<string, (typeof scanRows)[number]>();
    for (const scan of scanRows) if (!latest.has(scan.domainId)) latest.set(scan.domainId, scan);
    const latestIds = [...latest.values()].filter((s) => s.status === "completed").map((s) => s.id);
    const counts = latestIds.length
      ? await deps.db.select({ scanId: findings.scanId, severity: findings.severity }).from(findings).where(inArray(findings.scanId, latestIds))
      : [];
    return c.json({
      domains: rows.map((domain) => {
        const own = verifs.filter((v) => v.domainId === domain.id);
        const verified = own.find((v) => v.verifiedAt);
        const scan = latest.get(domain.id);
        const severities = counts.filter((f) => f.scanId === scan?.id).map((f) => f.severity);
        return {
          id: domain.id,
          hostname: domain.hostname,
          createdAt: domain.createdAt,
          verified: Boolean(verified),
          verifiedAt: verified?.verifiedAt ?? null,
          verifiedBy: verified?.method ?? null,
          latestScan: scan
            ? {
                id: scan.id,
                status: scan.status,
                finishedAt: scan.finishedAt,
                counts: {
                  critical: severities.filter((s) => s === "critical").length,
                  high: severities.filter((s) => s === "high").length,
                  medium: severities.filter((s) => s === "medium").length,
                  low: severities.filter((s) => s === "low").length
                }
              }
            : null
        };
      })
    });
  });

  app.post("/", async (c) => {
    const user = c.get("user");
    const body = await readJson(c, z.object({ hostname: z.string().min(1, "Enter a domain name.").max(300) }));
    let hostname: string;
    try {
      hostname = normaliseDomain(body.hostname);
    } catch (error) {
      throw new HttpError(400, "invalid_domain", error instanceof DomainError ? error.message : "That is not a valid domain name.");
    }
    const existing = await deps.db.select({ id: domains.id }).from(domains).where(and(eq(domains.userId, user.id), eq(domains.hostname, hostname))).limit(1);
    if (existing.length) throw new HttpError(409, "domain_exists", "You have already added this domain.");
    const token = createVerificationToken();
    const domain = await deps.db.transaction(async (tx) => {
      const [created] = await tx.insert(domains).values({ userId: user.id, hostname }).returning();
      if (!created) throw new HttpError(500, "server_error", "Could not add the domain.");
      await tx.insert(verifications).values([
        { domainId: created.id, method: "dns", token },
        { domainId: created.id, method: "file", token }
      ]);
      return created;
    });
    await audit(deps.db, user.id, "domain.added", hostname);
    return c.json({ domain: { id: domain.id, hostname, verified: false }, instructions: instructionsFor(hostname, token) }, 201);
  });

  app.get("/:id", async (c) => {
    const user = c.get("user");
    const domain = await ownedDomain(deps, user.id, c.req.param("id"));
    const verifs = await deps.db.select().from(verifications).where(eq(verifications.domainId, domain.id));
    const accounts = await deps.db.select({ label: testAccounts.label, email: testAccounts.email }).from(testAccounts).where(eq(testAccounts.domainId, domain.id));
    const history = await deps.db
      .select({ id: scans.id, status: scans.status, createdAt: scans.createdAt, finishedAt: scans.finishedAt })
      .from(scans)
      .where(eq(scans.domainId, domain.id))
      .orderBy(desc(scans.createdAt))
      .limit(20);
    const verified = verifs.find((v) => v.verifiedAt);
    const token = verifs[0]?.token ?? "";
    return c.json({
      domain: { id: domain.id, hostname: domain.hostname, verified: Boolean(verified), verifiedAt: verified?.verifiedAt ?? null, verifiedBy: verified?.method ?? null },
      instructions: instructionsFor(domain.hostname, token),
      testAccounts: accounts,
      scans: history
    });
  });

  app.post("/:id/verify", async (c) => {
    const user = c.get("user");
    const domain = await ownedDomain(deps, user.id, c.req.param("id"));
    const body = await readJson(c, z.object({ method: z.enum(["dns", "file"]) }));
    if (!deps.limiters.verify.take(`${user.id}|${domain.id}`).ok) throw new HttpError(429, "rate_limited", "Wait a minute before checking again.");
    const [record] = await deps.db.select().from(verifications).where(and(eq(verifications.domainId, domain.id), eq(verifications.method, body.method))).limit(1);
    if (!record) throw new HttpError(404, "not_found", "Verification record not found.");
    const ok = await deps.verify(body.method, domain.hostname, record.token).catch(() => false);
    const now = new Date();
    await deps.db.update(verifications).set({ lastCheckedAt: now, ...(ok ? { verifiedAt: now } : {}) }).where(eq(verifications.id, record.id));
    await audit(deps.db, user.id, ok ? "domain.verified" : "domain.verification_failed", domain.hostname, { method: body.method });
    if (!ok) {
      const hint = body.method === "dns" ? "DNS changes can take a few minutes to appear." : `Check that ${verificationFilePath} contains only the token.`;
      throw new HttpError(422, "not_verified", `Oluso could not find the token yet. ${hint}`);
    }
    return c.json({ verified: true, method: body.method, verifiedAt: now });
  });

  app.delete("/:id", async (c) => {
    const user = c.get("user");
    const domain = await ownedDomain(deps, user.id, c.req.param("id"));
    await deps.db.delete(domains).where(eq(domains.id, domain.id));
    await audit(deps.db, user.id, "domain.removed", domain.hostname);
    return c.json({ ok: true });
  });

  return app;
}
