import type { Database, SecretBox } from "@oluso/db";
import type { Config } from "./config.ts";
import type { WindowLimiter } from "./lib/rate-limit.ts";
import type { ScanQueue } from "./lib/scan-queue.ts";

export type Verifier = (method: "dns" | "file", hostname: string, token: string) => Promise<boolean>;

export type Deps = {
  db: Database;
  config: Config;
  queue: ScanQueue;
  secretBox: SecretBox;
  verify: Verifier;
  limiters: { login: WindowLimiter; register: WindowLimiter; verify: WindowLimiter };
};

export type AppEnv = {
  Variables: {
    user: { id: string; email: string };
    sessionToken: string;
  };
};
