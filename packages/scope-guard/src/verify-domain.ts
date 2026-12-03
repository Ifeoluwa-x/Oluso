import { randomBytes } from "node:crypto";
import { resolveTxt } from "node:dns/promises";
import { GuardedHttpClient } from "./guarded-http-client.ts";
import { ScopeGuard, type GuardOptions } from "./scope-guard.ts";

export type VerificationMethod = "dns" | "file";

export const verificationFilePath = "/.well-known/oluso-verify.txt";

export function createVerificationToken(): string {
  return `oluso-${randomBytes(16).toString("hex")}`;
}

export function dnsRecordName(domain: string): string {
  return `_oluso-verify.${domain}`;
}

export type TxtResolver = (name: string) => Promise<string[][]>;

export async function verifyByDns(domain: string, token: string, resolver: TxtResolver = resolveTxt): Promise<boolean> {
  try {
    const records = await resolver(dnsRecordName(domain));
    return records.some((parts) => parts.join("").trim() === token);
  } catch {
    return false;
  }
}

export async function verifyByFile(domain: string, token: string, options: GuardOptions = {}, scheme = "https"): Promise<boolean> {
  const guard = new ScopeGuard({ verifiedHost: domain, includeSubdomains: false, backends: [], readOnlyPosts: [] }, options);
  const client = new GuardedHttpClient(guard, { maxRedirects: 3, timeoutMs: 10_000, maxBodyBytes: 4096 });
  const port = options.testbed ? `:${options.testbed.ports[0]}` : "";
  try {
    const response = await client.fetch(`${scheme}://${domain}${port}${verificationFilePath}`);
    if (response.status !== 200) return false;
    return response.body.split(/\r?\n/).some((line) => line.trim() === token);
  } catch {
    return false;
  } finally {
    await client.close();
  }
}

export async function verifyOwnership(
  method: VerificationMethod,
  domain: string,
  token: string,
  deps: { txt?: TxtResolver; guard?: GuardOptions; scheme?: string } = {}
): Promise<boolean> {
  return method === "dns" ? verifyByDns(domain, token, deps.txt) : verifyByFile(domain, token, deps.guard, deps.scheme);
}
