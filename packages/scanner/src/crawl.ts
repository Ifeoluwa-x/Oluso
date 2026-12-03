import { ScopeError, type GuardedHttpClient, type HttpResponse } from "@oluso/scope-guard";
import type { CrawlResult, ObservedRequest, ObservedResponse, Script } from "./types.ts";

export type CrawlOptions = {
  maxPages: number;
  chromePath?: string;
  waitMs?: number;
};

const isHtml = (response: HttpResponse) => /text\/html/i.test(response.headers["content-type"] ?? "") || /^\s*<!doctype html/i.test(response.body);

const observe = (response: HttpResponse): ObservedResponse => ({
  url: response.url,
  status: response.status,
  headers: response.headers,
  setCookies: response.setCookies
});

export function scriptSources(html: string, base: string): string[] {
  const sources = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1] as string);
  const preloads = [...html.matchAll(/<link\b[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["']/gi)].map((m) => m[1] as string);
  return [...new Set([...sources, ...preloads])].flatMap((src) => {
    try {
      return [new URL(src, base).toString()];
    } catch {
      return [];
    }
  });
}

export function sameOriginLinks(html: string, base: string): string[] {
  const origin = new URL(base).origin;
  const links = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"'#]+)["']/gi)) {
    try {
      const url = new URL(match[1] as string, base);
      url.hash = "";
      if (url.origin === origin && !/\.(png|jpe?g|gif|svg|webp|pdf|zip|ico|css)$/i.test(url.pathname)) links.add(url.toString());
    } catch {
      continue;
    }
  }
  return [...links];
}

export function importedChunks(code: string, base: string): string[] {
  const chunks = new Set<string>();
  for (const match of code.matchAll(/(?:import\(|from\s*)["'`](\.{0,2}\/[^"'`]+\.m?js)["'`]/g)) {
    try {
      chunks.add(new URL(match[1] as string, base).toString());
    } catch {
      continue;
    }
  }
  return [...chunks];
}

async function safeFetch(client: GuardedHttpClient, url: string, blocked: string[], headers?: Record<string, string>) {
  try {
    return await client.fetch(url, { headers });
  } catch (error) {
    if (error instanceof ScopeError) {
      blocked.push(url);
      return null;
    }
    return null;
  }
}

export async function httpCrawl(client: GuardedHttpClient, startUrl: string, options: CrawlOptions): Promise<CrawlResult> {
  const blocked: string[] = [];
  const responses: ObservedResponse[] = [];
  const requests: ObservedRequest[] = [];
  const scripts: Script[] = [];
  const seenScripts = new Set<string>();
  const pages: string[] = [];

  const first = await client.fetch(startUrl);
  responses.push(observe(first));
  requests.push({ url: startUrl, method: "GET", headers: {} });

  const queue = [first.url];
  const visited = new Set<string>();
  let document: CrawlResult["document"] = { ...observe(first), body: first.body };

  const loadScripts = async (urls: string[]) => {
    for (const url of urls) {
      if (seenScripts.has(url) || seenScripts.size >= 40) continue;
      seenScripts.add(url);
      const response = await safeFetch(client, url, blocked);
      if (!response) continue;
      responses.push(observe(response));
      requests.push({ url, method: "GET", headers: {} });
      if (response.status >= 400 || isHtml(response)) continue;
      scripts.push({ url: response.url, body: response.body });
      await loadScripts(importedChunks(response.body, response.url));
    }
  };

  while (queue.length && pages.length < options.maxPages) {
    const url = queue.shift() as string;
    if (visited.has(url)) continue;
    visited.add(url);
    const response = url === first.url ? first : await safeFetch(client, url, blocked);
    if (!response || !isHtml(response)) continue;
    if (url !== first.url) {
      responses.push(observe(response));
      requests.push({ url, method: "GET", headers: {} });
    } else {
      document = { ...observe(response), body: response.body };
    }
    pages.push(url);
    await loadScripts(scriptSources(response.body, response.url));
    for (const link of sameOriginLinks(response.body, response.url)) if (!visited.has(link)) queue.push(link);
  }

  return { startUrl, document, pages, scripts, responses, requests, blocked };
}

export async function browserCrawl(client: GuardedHttpClient, startUrl: string, options: CrawlOptions): Promise<CrawlResult> {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({
    executablePath: options.chromePath ?? process.env.CHROME_PATH ?? "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
  });

  const blocked: string[] = [];
  const responses: ObservedResponse[] = [];
  const requests: ObservedRequest[] = [];
  const scripts = new Map<string, Script>();
  const pages: string[] = [];
  let document: CrawlResult["document"] | null = null;

  try {
    const context = await browser.newContext({ serviceWorkers: "block", ignoreHTTPSErrors: false });
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = request.url();
      if (!/^https?:/i.test(url)) return route.abort();
      requests.push({ url, method: request.method(), headers: request.headers() });
      try {
        const response = await client.fetch(url, {
          method: request.method(),
          headers: forwardHeaders(request.headers()),
          body: request.postData() ?? undefined,
          followRedirects: true
        });
        responses.push(observe(response));
        const type = response.headers["content-type"] ?? "";
        if (request.resourceType() === "script" || /javascript/i.test(type)) {
          if (response.status < 400 && !isHtml(response)) scripts.set(response.url, { url: response.url, body: response.body });
        }
        if (request.isNavigationRequest() && !document && isHtml(response)) {
          document = { ...observe(response), body: response.body };
        }
        const headers = { ...response.headers };
        delete headers["content-length"];
        delete headers["content-encoding"];
        delete headers["transfer-encoding"];
        delete headers["set-cookie"];
        await route.fulfill({ status: response.status, headers, body: response.body });
      } catch (error) {
        if (error instanceof ScopeError) blocked.push(`${request.method()} ${url}`);
        await route.abort("blockedbyclient").catch(() => undefined);
      }
    });

    const page = await context.newPage();
    const queue = [startUrl];
    const visited = new Set<string>();
    while (queue.length && pages.length < options.maxPages) {
      const url = queue.shift() as string;
      if (visited.has(url)) continue;
      visited.add(url);
      try {
        await page.goto(url, { waitUntil: "load", timeout: 20_000 });
        await page.waitForTimeout(options.waitMs ?? 1200);
      } catch {
        continue;
      }
      pages.push(url);
      const html = await page.content();
      for (const link of sameOriginLinks(html, page.url())) if (!visited.has(link)) queue.push(link);
    }
    await context.close();
  } finally {
    await browser.close();
  }

  if (!document) {
    const fallback = await client.fetch(startUrl);
    responses.push(observe(fallback));
    document = { ...observe(fallback), body: fallback.body };
  }

  return { startUrl, document, pages, scripts: [...scripts.values()], responses, requests, blocked };
}

function forwardHeaders(headers: Record<string, string>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (/^(host|connection|content-length|accept-encoding|cookie|user-agent)$/i.test(key)) continue;
    result[key] = value;
  }
  return result;
}
