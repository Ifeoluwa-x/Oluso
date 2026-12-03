import { z } from "zod";

export const severityLevels = ["info", "low", "medium", "high", "critical"] as const;

export const severitySchema = z.enum(severityLevels);

export const checkSchema = z
  .object({
    id: z.string().regex(/^C\d{2}$/),
    name: z.string().min(5),
    kind: z.enum(["passive", "active"]),
    backend: z.enum(["any", "supabase", "firebase"]),
    requires: z.enum(["none", "testAccounts"]),
    owasp: z.array(z.string().regex(/^A\d{2}:2025$/)).min(1),
    cwe: z.array(z.string().regex(/^CWE-\d+$/)),
    owaspNote: z.string().min(10).optional(),
    ndpa: z.array(z.string()).min(1),
    baseSeverity: severitySchema,
    severityWithPersonalData: severitySchema.optional(),
    summary: z.string().min(20),
    remediation: z.array(z.string().min(10)).min(2),
    ndpaNote: z.string().min(20).optional(),
    evidence: z.string().min(10)
  })
  .strict()
  .refine((check) => check.cwe.length > 0 || check.owaspNote !== undefined, {
    message: "A check with no CWE must explain its OWASP mapping in owaspNote"
  });

export const owaspCategorySchema = z
  .object({
    id: z.string().regex(/^A\d{2}:2025$/),
    name: z.string().min(3),
    url: z.string().url(),
    relevantCwes: z.array(z.string().regex(/^CWE-\d+$/)).min(1)
  })
  .strict();

export const ndpaSectionSchema = z
  .object({
    key: z.string().regex(/^s\d+$/),
    section: z.string().min(3),
    title: z.string().min(3),
    plainSummary: z.string().min(20)
  })
  .strict();

export const personalDataIndicatorsSchema = z
  .object({
    terms: z.array(z.string().min(2)).min(1)
  })
  .strict();

export type Severity = z.infer<typeof severitySchema>;
export type Check = z.infer<typeof checkSchema>;
export type OwaspCategory = z.infer<typeof owaspCategorySchema>;
export type NdpaSection = z.infer<typeof ndpaSectionSchema>;
