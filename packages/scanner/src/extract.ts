import type { CrawlResult } from "./types.ts";

export type SupabaseConfig = { url: string; host: string; key: string };
export type FirebaseConfig = { databaseURL?: string; projectId?: string };

const unique = <T>(items: T[]) => [...new Set(items)];

export function allCode(crawl: CrawlResult): string {
  return [crawl.document.body, ...crawl.scripts.map((script) => script.body)].join("\n");
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export const jwtPattern = /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;

export function findSupabase(code: string, observedUrls: string[] = []): SupabaseConfig | null {
  const urlPattern = /https?:\/\/[a-z0-9-]+\.supabase\.(?:co|test)(?::\d+)?/gi;
  const urls = unique([...(code.match(urlPattern) ?? []), ...observedUrls.flatMap((u) => u.match(urlPattern) ?? [])]);
  const url = urls[0];
  if (!url) return null;
  const publishable = code.match(/sb_publishable_[A-Za-z0-9_-]{10,}/)?.[0];
  const anonJwt = (code.match(jwtPattern) ?? []).find((token) => decodeJwtPayload(token)?.role === "anon");
  const key = publishable ?? anonJwt;
  if (!key) return null;
  return { url: url.replace(/\/$/, ""), host: new URL(url).hostname, key };
}

export function supabaseHeaders(key: string, bearer?: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key };
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  else if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;
  return headers;
}

export function findTables(code: string): string[] {
  const tables: string[] = [];
  for (const match of code.matchAll(/\.from\(\s*["'`]([A-Za-z0-9_]+)["'`]\s*\)/g)) {
    const before = code.slice(Math.max(0, (match.index ?? 0) - 20), match.index ?? 0);
    if (/storage\s*$/.test(before) || /\bArray\s*$/.test(before)) continue;
    tables.push(match[1] as string);
  }
  return unique(tables);
}

export function findBuckets(code: string): string[] {
  return unique([...code.matchAll(/storage\s*\.\s*from\(\s*["'`]([A-Za-z0-9_.-]+)["'`]/g)].map((m) => m[1] as string));
}

export function findFirebase(code: string): FirebaseConfig | null {
  const databaseURL = /databaseURL\s*:\s*["']([^"']+)["']/.exec(code)?.[1];
  const projectId = /projectId\s*:\s*["']([a-z0-9-]+)["']/.exec(code)?.[1];
  if (!databaseURL && !projectId) return null;
  return { databaseURL, projectId };
}

export function findCollections(code: string): string[] {
  const names = [
    ...[...code.matchAll(/\bcollection\(\s*[A-Za-z_$][\w$]*\s*,\s*["'`]([A-Za-z0-9_]+)["'`]/g)].map((m) => m[1] as string),
    ...[...code.matchAll(/\.collection\(\s*["'`]([A-Za-z0-9_]+)["'`]/g)].map((m) => m[1] as string)
  ];
  return unique(names);
}

export function findApiPaths(code: string, observed: string[], origin: string): string[] {
  const fromCode = [...code.matchAll(/["'`](\/api\/[A-Za-z0-9_\-/]+)["'`]/g)].map((m) => m[1] as string);
  const fromNetwork = observed
    .filter((url) => url.startsWith(origin))
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/api/"));
  return unique([...fromCode, ...fromNetwork]).slice(0, 25);
}

export function parseJsonRows(body: string): Record<string, unknown>[] | null {
  try {
    const parsed = JSON.parse(body) as unknown;
    if (Array.isArray(parsed)) return parsed.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null);
    if (parsed && typeof parsed === "object") {
      const values = Object.values(parsed as Record<string, unknown>);
      const nested = values.find((value) => Array.isArray(value));
      if (Array.isArray(nested)) return nested.filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null);
      return [parsed as Record<string, unknown>];
    }
    return null;
  } catch {
    return null;
  }
}

export const ownershipColumns = /^(user_id|userid|owner_id|owner|profile_id|created_by|customer_id|uid|author_id|member_id|account_id)$/i;

export function fieldsOf(rows: Record<string, unknown>[]): string[] {
  return unique(rows.flatMap((row) => Object.keys(row)));
}

export function mask(secret: string): string {
  if (secret.length <= 12) return `${secret.slice(0, 2)}…`;
  return `${secret.slice(0, 6)}…${secret.slice(-4)}`;
}
