import { auditEvents, type Database } from "@oluso/db";

export async function audit(db: Database, userId: string | null, action: string, target: string, detail?: Record<string, unknown>) {
  await db.insert(auditEvents).values({ userId, action, target, detail: detail ?? null });
}
