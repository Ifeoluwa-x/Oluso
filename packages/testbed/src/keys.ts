import { createHash } from "node:crypto";
import { signJwt } from "./jwt.ts";
import type { AppSpec } from "./variants.ts";

export type AppKeys = { jwtSecret: string; publicKey: string; secretKey: string };

const digest = (seed: string, length: number) => createHash("sha256").update(seed).digest("hex").slice(0, length);

export function keysFor(app: AppSpec): AppKeys {
  const jwtSecret = digest(`jwt:${app.appId}`, 48);
  if (app.keyStyle === "new") {
    return {
      jwtSecret,
      publicKey: `sb_publishable_${digest(`pub:${app.appId}`, 22)}`,
      secretKey: `sb_secret_${digest(`sec:${app.appId}`, 22)}`
    };
  }
  const base = { iss: "supabase", ref: app.appId, iat: 1767225600, exp: 2082758400 };
  return {
    jwtSecret,
    publicKey: signJwt({ ...base, role: "anon" }, jwtSecret),
    secretKey: signJwt({ ...base, role: "service_role" }, jwtSecret)
  };
}

export function fakeSecret(provider: "stripe" | "openai" | "paystack", appId: string): string {
  const hex = digest(`${provider}:${appId}`, 64);
  if (provider === "paystack") return `sk_live_${hex.slice(0, 40)}`;
  if (provider === "openai") return `sk-proj-${Buffer.from(hex).toString("base64url").slice(0, 48)}`;
  return `sk_live_51${Buffer.from(hex).toString("base64url").replace(/[-_]/g, "x").slice(0, 30)}`;
}
