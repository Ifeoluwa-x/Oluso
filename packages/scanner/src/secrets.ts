import { decodeJwtPayload, jwtPattern } from "./extract.ts";

export type SecretHit = { provider: string; resource: string; value: string };

const providers: { provider: string; pattern: RegExp; accept?: (value: string) => boolean }[] = [
  { provider: "paystack", pattern: /\bsk_(?:live|test)_[a-f0-9]{40}(?![A-Za-z0-9])/g },
  {
    provider: "stripe",
    pattern: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{24,}(?![A-Za-z0-9])/g,
    accept: (value) => !/^sk_(?:live|test)_[a-f0-9]{40}$/.test(value)
  },
  { provider: "openai", pattern: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}(?![A-Za-z0-9_-])/g, accept: (v) => !v.startsWith("sk-ant-") },
  { provider: "anthropic", pattern: /\bsk-ant-[A-Za-z0-9_-]{32,}/g },
  { provider: "flutterwave", pattern: /\bFLWSECK(?:_TEST)?-[A-Za-z0-9]{20,}-X\b/g },
  { provider: "resend", pattern: /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{16,}\b/g },
  { provider: "github", pattern: /\b(?:ghp|github_pat)_[A-Za-z0-9_]{30,}\b/g }
];

export function entropy(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let total = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    total -= p * Math.log2(p);
  }
  return total;
}

export function findThirdPartySecrets(code: string): SecretHit[] {
  const hits = new Map<string, SecretHit>();
  for (const { provider, pattern, accept } of providers) {
    for (const match of code.matchAll(pattern)) {
      const value = match[0];
      if (accept && !accept(value)) continue;
      if (entropy(value) < 3.5) continue;
      if (/(?:x{6,}|your|example|placeholder|dummy)/i.test(value)) continue;
      const resource = `${provider}-secret-key`;
      if (!hits.has(resource)) hits.set(resource, { provider, resource, value });
    }
  }
  return [...hits.values()];
}

export function findSupabaseSecretKey(code: string): string | null {
  const secret = code.match(/\bsb_secret_[A-Za-z0-9_-]{10,}/)?.[0];
  if (secret) return secret;
  for (const token of code.match(jwtPattern) ?? []) {
    if (decodeJwtPayload(token)?.role === "service_role") return token;
  }
  return null;
}
