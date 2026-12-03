import { Agent, request } from "undici";
import { ScopeError } from "./errors.ts";
import { RateLimiter } from "./rate-limiter.ts";
import type { ScopeGuard } from "./scope-guard.ts";

export type HttpRequest = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  followRedirects?: boolean;
};

export type HttpResponse = {
  url: string;
  status: number;
  headers: Record<string, string>;
  setCookies: string[];
  body: string;
  truncated: boolean;
};

export type ClientOptions = {
  maxRedirects?: number;
  timeoutMs?: number;
  maxBodyBytes?: number;
  limiter?: RateLimiter;
  userAgent?: string;
};

export class GuardedHttpClient {
  readonly guard: ScopeGuard;
  private readonly maxRedirects: number;
  private readonly timeoutMs: number;
  private readonly maxBodyBytes: number;
  private readonly limiter: RateLimiter;
  private readonly userAgent: string;
  private readonly agents = new Map<string, Agent>();
  requestCount = 0;

  constructor(guard: ScopeGuard, options: ClientOptions = {}) {
    this.guard = guard;
    this.maxRedirects = options.maxRedirects ?? 5;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxBodyBytes = options.maxBodyBytes ?? 5 * 1024 * 1024;
    this.limiter = options.limiter ?? new RateLimiter();
    this.userAgent = options.userAgent ?? "OlusoScanner/1.0 (+https://oluso.live)";
  }

  async fetch(rawUrl: string, init: HttpRequest = {}): Promise<HttpResponse> {
    let current = rawUrl;
    let method = (init.method ?? "GET").toUpperCase();
    let body = init.body;

    for (let hop = 0; hop <= this.maxRedirects; hop += 1) {
      const approved = await this.guard.approve(current, method);
      await this.limiter.take(approved.url.host);
      this.requestCount += 1;

      const response = await request(approved.url, {
        method: method as "GET",
        headers: { "user-agent": this.userAgent, ...init.headers },
        body,
        dispatcher: this.agentFor(approved.url.hostname, approved.address, approved.family),
        headersTimeout: this.timeoutMs,
        bodyTimeout: this.timeoutMs,
        maxRedirections: 0
      } as Parameters<typeof request>[1]);

      const headers = flattenHeaders(response.headers);
      const setCookies = toArray(response.headers["set-cookie"]);
      const location = headers["location"];

      if (init.followRedirects !== false && response.statusCode >= 300 && response.statusCode < 400 && location) {
        await response.body.dump();
        current = new URL(location, approved.url).toString();
        if (response.statusCode === 303 || ((response.statusCode === 301 || response.statusCode === 302) && method === "POST")) {
          method = "GET";
          body = undefined;
        }
        continue;
      }

      const { text, truncated } = await readLimited(response.body, this.maxBodyBytes);
      return { url: approved.url.toString(), status: response.statusCode, headers, setCookies, body: text, truncated };
    }

    throw new ScopeError("too-many-redirects", rawUrl);
  }

  async close(): Promise<void> {
    await Promise.all([...this.agents.values()].map((agent) => agent.close()));
    this.agents.clear();
  }

  private agentFor(hostname: string, address: string, family: 4 | 6): Agent {
    const key = `${hostname}|${address}`;
    let agent = this.agents.get(key);
    if (!agent) {
      agent = new Agent({
        connect: {
          lookup: (_host: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
            if (options?.all) callback(null, [{ address, family }]);
            else callback(null, address, family);
          }
        }
      } as ConstructorParameters<typeof Agent>[0]);
      this.agents.set(key, agent);
    }
    return agent;
  }
}

function toArray(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function flattenHeaders(raw: Record<string, string | string[] | undefined>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue;
    result[key.toLowerCase()] = Array.isArray(value) ? value.join(", ") : value;
  }
  return result;
}

async function readLimited(stream: AsyncIterable<Buffer>, limit: number): Promise<{ text: string; truncated: boolean }> {
  const chunks: Buffer[] = [];
  let size = 0;
  let truncated = false;
  for await (const chunk of stream) {
    if (size + chunk.length > limit) {
      chunks.push(chunk.subarray(0, limit - size));
      truncated = true;
      break;
    }
    chunks.push(chunk);
    size += chunk.length;
  }
  return { text: Buffer.concat(chunks).toString("utf8"), truncated };
}
