import { relations } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid, type AnyPgColumn } from "drizzle-orm/pg-core";

export const verificationMethod = pgEnum("verification_method", ["dns", "file"]);
export const accountLabel = pgEnum("account_label", ["A", "B"]);
export const scanStatus = pgEnum("scan_status", ["queued", "running", "completed", "failed"]);
export const severity = pgEnum("severity", ["info", "low", "medium", "high", "critical"]);
export const confidence = pgEnum("confidence", ["confirmed", "likely"]);
export const rescanLabel = pgEnum("rescan_label", ["new", "persisting"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt()
}, (t) => [uniqueIndex("users_email_unique").on(t.email)]);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt()
}, (t) => [uniqueIndex("sessions_token_unique").on(t.tokenHash)]);

export const domains = pgTable("domains", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hostname: text("hostname").notNull(),
  createdAt: createdAt()
}, (t) => [uniqueIndex("domains_user_host_unique").on(t.userId, t.hostname)]);

export const verifications = pgTable("verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  domainId: uuid("domain_id").notNull().references(() => domains.id, { onDelete: "cascade" }),
  method: verificationMethod("method").notNull(),
  token: text("token").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  createdAt: createdAt()
}, (t) => [index("verifications_domain_idx").on(t.domainId)]);

export const testAccounts = pgTable("test_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  domainId: uuid("domain_id").notNull().references(() => domains.id, { onDelete: "cascade" }),
  label: accountLabel("label").notNull(),
  email: text("email").notNull(),
  passwordEncrypted: text("password_encrypted"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: createdAt()
}, (t) => [uniqueIndex("test_accounts_domain_label_unique").on(t.domainId, t.label)]);

export const scans = pgTable("scans", {
  id: uuid("id").primaryKey().defaultRandom(),
  domainId: uuid("domain_id").notNull().references(() => domains.id, { onDelete: "cascade" }),
  previousScanId: uuid("previous_scan_id").references((): AnyPgColumn => scans.id, { onDelete: "set null" }),
  status: scanStatus("status").notNull().default("queued"),
  url: text("url").notNull(),
  useTestAccounts: boolean("use_test_accounts").notNull().default(false),
  step: text("step"),
  error: text("error"),
  stats: jsonb("stats"),
  notes: jsonb("notes").$type<string[]>(),
  manualReview: jsonb("manual_review").$type<{ checkId: string; resource: string; note: string }[]>(),
  blockedRequests: integer("blocked_requests").notNull().default(0),
  reportPdfKey: text("report_pdf_key"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: createdAt()
}, (t) => [index("scans_domain_idx").on(t.domainId, t.createdAt)]);

export const findings = pgTable("findings", {
  id: uuid("id").primaryKey().defaultRandom(),
  scanId: uuid("scan_id").notNull().references(() => scans.id, { onDelete: "cascade" }),
  checkId: text("check_id").notNull(),
  resource: text("resource").notNull(),
  severity: severity("severity").notNull(),
  confidence: confidence("confidence").notNull(),
  personalDataFields: jsonb("personal_data_fields").$type<string[]>().notNull().default([]),
  evidenceMasked: text("evidence_masked").notNull(),
  fingerprint: text("fingerprint").notNull(),
  rescanLabel: rescanLabel("rescan_label").notNull().default("new"),
  createdAt: createdAt()
}, (t) => [index("findings_scan_idx").on(t.scanId), index("findings_fingerprint_idx").on(t.fingerprint)]);

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull(),
  detail: jsonb("detail"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow()
}, (t) => [index("audit_user_idx").on(t.userId, t.at)]);

export const usersRelations = relations(users, ({ many }) => ({ domains: many(domains), auditEvents: many(auditEvents) }));
export const domainsRelations = relations(domains, ({ one, many }) => ({
  user: one(users, { fields: [domains.userId], references: [users.id] }),
  verifications: many(verifications),
  testAccounts: many(testAccounts),
  scans: many(scans)
}));
export const verificationsRelations = relations(verifications, ({ one }) => ({ domain: one(domains, { fields: [verifications.domainId], references: [domains.id] }) }));
export const testAccountsRelations = relations(testAccounts, ({ one }) => ({ domain: one(domains, { fields: [testAccounts.domainId], references: [domains.id] }) }));
export const scansRelations = relations(scans, ({ one, many }) => ({
  domain: one(domains, { fields: [scans.domainId], references: [domains.id] }),
  findings: many(findings)
}));
export const findingsRelations = relations(findings, ({ one }) => ({ scan: one(scans, { fields: [findings.scanId], references: [scans.id] }) }));
