import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { auditEvents } from "@oluso/db";
import type { AppEnv, Deps } from "../context.ts";
import { requireUser } from "../middleware.ts";

export function auditRoutes(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use("*", requireUser(deps));
  app.get("/", async (c) => {
    const events = await deps.db
      .select({ id: auditEvents.id, action: auditEvents.action, target: auditEvents.target, detail: auditEvents.detail, at: auditEvents.at })
      .from(auditEvents)
      .where(eq(auditEvents.userId, c.get("user").id))
      .orderBy(desc(auditEvents.at))
      .limit(100);
    return c.json({ events });
  });
  return app;
}
