import type { GuardedHttpClient, HttpResponse } from "@oluso/scope-guard";
import { allCode, mask } from "./extract.ts";
import { findSupabaseSecretKey, findThirdPartySecrets } from "./secrets.ts";
import type { CrawlResult, RawFinding } from "./types.ts";

export type PassiveContext = {
  crawl: CrawlResult;
  client: GuardedHttpClient;
  origin: string;
  enabled: (checkId: string) => boolean;
};

const finding = (checkId: string, resource: string, evidence: string, confidence: RawFinding["confidence"] = "confirmed"): RawFinding => ({
  checkId,
  resource,
  confidence,
  evidence,
  personalDataFields: []
});

async function tryFetch(client: GuardedHttpClient, url: string, headers?: Record<string, string>): Promise<HttpResponse | null> {
  try {
    return await client.fetch(url, { headers, followRedirects: false });
  } catch {
    return null;
  }
}

const looksLikeHtml = (body: string) => /^\s*(<!doctype html|<html|<head|<body)/i.test(body);

export function checkSecrets(crawl: CrawlResult): RawFinding[] {
  const code = allCode(crawl);
  const findings: RawFinding[] = [];
  const service = findSupabaseSecretKey(code);
  if (service) {
    findings.push(finding("C01", "supabase-secret-key", `A key with full database access (${mask(service)}) appears in the JavaScript sent to every visitor.`));
  }
  for (const hit of findThirdPartySecrets(code)) {
    findings.push(finding("C02", hit.resource, `A ${hit.provider} secret key (${mask(hit.value)}) appears in the JavaScript sent to every visitor.`));
  }
  return findings;
}

export async function checkSourceMaps(ctx: PassiveContext): Promise<RawFinding[]> {
  const candidates = new Set<string>();
  for (const script of ctx.crawl.scripts) {
    const comment = /\/\/[#@]\s*sourceMappingURL=([^\s'"]+)/.exec(script.body)?.[1];
    if (comment && !comment.startsWith("data:")) candidates.add(new URL(comment, script.url).toString());
    if (script.url.startsWith(ctx.origin)) candidates.add(`${script.url.split("?")[0]}.map`);
  }
  for (const url of [...candidates].slice(0, 10)) {
    const response = await tryFetch(ctx.client, url);
    if (!response || response.status !== 200 || looksLikeHtml(response.body)) continue;
    try {
      const map = JSON.parse(response.body) as { sources?: unknown };
      if (Array.isArray(map.sources) && map.sources.length > 0) {
        return [finding("C03", "source-maps", `${new URL(url).pathname} returns a source map listing ${map.sources.length} original source files.`)];
      }
    } catch {
      continue;
    }
  }
  return [];
}

export async function checkEnvFiles(ctx: PassiveContext): Promise<RawFinding[]> {
  for (const path of ["/.env", "/.env.local", "/.env.production"]) {
    const response = await tryFetch(ctx.client, `${ctx.origin}${path}`);
    if (!response || response.status !== 200 || looksLikeHtml(response.body)) continue;
    const lines = response.body.split(/\r?\n/).filter((line) => /^\s*(export\s+)?[A-Z][A-Z0-9_]*\s*=/.test(line));
    if (lines.length >= 1) {
      const names = lines.map((line) => line.split("=")[0]?.replace(/^\s*export\s+/, "").trim()).slice(0, 6);
      return [finding("C04", "/.env", `${path} is public and contains ${lines.length} settings (${names.join(", ")}).`)];
    }
  }
  return [];
}

export async function checkGitFolder(ctx: PassiveContext): Promise<RawFinding[]> {
  const head = await tryFetch(ctx.client, `${ctx.origin}/.git/HEAD`);
  if (head && head.status === 200 && /^ref:\s*refs\//.test(head.body.trim())) {
    return [finding("C05", "/.git", "/.git/HEAD is public, so the project's history can be downloaded.")];
  }
  const config = await tryFetch(ctx.client, `${ctx.origin}/.git/config`);
  if (config && config.status === 200 && /^\s*\[core\]/m.test(config.body) && !looksLikeHtml(config.body)) {
    return [finding("C05", "/.git", "/.git/config is public, so the project's history can be downloaded.")];
  }
  return [];
}

export function checkHeaders(crawl: CrawlResult): RawFinding[] {
  const headers = crawl.document.headers;
  const missing: string[] = [];
  const csp = headers["content-security-policy"] ?? "";
  if (!csp && !headers["x-frame-options"]) missing.push("Content-Security-Policy");
  if (!headers["strict-transport-security"]) missing.push("Strict-Transport-Security");
  if (!/nosniff/i.test(headers["x-content-type-options"] ?? "")) missing.push("X-Content-Type-Options");
  if (!headers["referrer-policy"]) missing.push("Referrer-Policy");
  if (missing.length === 0) return [];
  return [finding("C06", "security-headers", `The home page is missing: ${missing.join(", ")}.`)];
}

const sessionLike = /(sess|token|auth|sid|jwt|login|remember)/i;

export function parseSetCookie(header: string): { name: string; attributes: Set<string>; sameSite?: string } {
  const [pair, ...attrs] = header.split(";");
  const name = (pair ?? "").split("=")[0]?.trim() ?? "";
  const attributes = new Set<string>();
  let sameSite: string | undefined;
  for (const attr of attrs) {
    const [key, value] = attr.trim().split("=");
    const lower = (key ?? "").toLowerCase();
    attributes.add(lower);
    if (lower === "samesite") sameSite = value?.trim().toLowerCase();
  }
  return { name, attributes, sameSite };
}

export function checkCookies(crawl: CrawlResult): RawFinding[] {
  const origin = new URL(crawl.startUrl).origin;
  const cookies = new Map<string, string>();
  for (const response of [crawl.document, ...crawl.responses]) {
    if (!response.url.startsWith(origin)) continue;
    for (const header of response.setCookies) {
      const parsed = parseSetCookie(header);
      if (parsed.name && !cookies.has(parsed.name)) cookies.set(parsed.name, header);
    }
  }
  const findings: RawFinding[] = [];
  for (const [name, header] of cookies) {
    const cookie = parseSetCookie(header);
    const problems: string[] = [];
    if (!cookie.attributes.has("secure")) problems.push("Secure");
    if (!cookie.sameSite) problems.push("SameSite");
    else if (cookie.sameSite === "none" && !cookie.attributes.has("secure")) problems.push("SameSite=None without Secure");
    if (sessionLike.test(name) && !cookie.attributes.has("httponly")) problems.push("HttpOnly");
    if (problems.length) findings.push(finding("C07", name, `The cookie ${name} is set without ${problems.join(", ")}.`));
  }
  return findings;
}

const stackPatterns = [
  /\n\s+at\s+[\w.<>[\]\s]+\(?\/?[\w/.-]+:\d+:\d+\)?/,
  /Traceback \(most recent call last\)/,
  /node_modules\//,
  /\bat\s+Object\.<anonymous>/,
  /(?:SQLSTATE|PG::|ORA-\d{5}|SequelizeDatabaseError|PrismaClient\w*Error)/,
  /Fatal error:.+ on line \d+/,
  /Exception in thread "main"/,
  /Microsoft\.AspNetCore|System\.NullReferenceException/
];

export const revealsInternals = (body: string) => stackPatterns.some((pattern) => pattern.test(body));

export async function checkErrorPages(ctx: PassiveContext, apiPaths: string[]): Promise<RawFinding[]> {
  const probe = `${ctx.origin}/api/oluso-probe-${Date.now().toString(36)}`;
  const urls = [probe, ...apiPaths.slice(0, 5).map((path) => `${ctx.origin}${path}?id=oluso'probe`)];
  for (const url of urls) {
    const response = await tryFetch(ctx.client, url);
    if (response && response.status >= 400 && revealsInternals(response.body)) {
      return [finding("C08", "error-pages", `${new URL(url).pathname} returned an error with a stack trace or internal file paths (status ${response.status}).`)];
    }
  }
  return [];
}
