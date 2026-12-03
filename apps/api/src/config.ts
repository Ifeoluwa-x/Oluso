import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://127.0.0.1:6379"),
  ENCRYPTION_KEY: z.string().min(32),
  APP_ORIGIN: z.string().url().default("http://localhost:3000"),
  OLUSO_TESTBED: z.enum(["0", "1"]).default("0"),
  TESTBED_PORT: z.coerce.number().int().positive().default(54321),
  MAX_ACTIVE_SCANS_PER_USER: z.coerce.number().int().positive().default(2),
  MAX_SCANS_PER_HOUR: z.coerce.number().int().positive().default(20)
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    throw new Error(`Invalid configuration. ${problems}`);
  }
  return parsed.data;
}
