import { lookup } from "node:dns/promises";
import { ScopeError } from "./errors.ts";
import { classifyAddress, isIpLiteral } from "./ip-policy.ts";
import { hostMatches } from "./domain.ts";

export type HostRule = { host: string; pathPrefix?: string };

export type ReadOnlyPostRule = { host: string; pathPattern: RegExp };

export type Scope = {
  verifiedHost: string;
  includeSubdomains: boolean;
  backends: HostRule[];
  readOnlyPosts: ReadOnlyPostRule[];
};

export type Resolver = (host: string) => Promise<string[]>;

export type TestbedOverride = {
  hosts: Map<string, string>;
  ports: number[];
};

export type GuardOptions = {
  resolver?: Resolver;
  testbed?: TestbedOverride;
  onDecision?: (decision: GuardDecision) => void;
};

export type GuardDecision = {
  url: string;
  method: string;
  allowed: boolean;
  reason?: string;
  address?: string;
};

export type Approved = { url: URL; address: string; family: 4 | 6 };

const readMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export const systemResolver: Resolver = async (host) => {
  const results = await lookup(host, { all: true, verbatim: true });
  return results.map((entry) => entry.address);
};

export class ScopeGuard {
  readonly scope: Scope;
  private readonly resolver: Resolver;
  private readonly testbed?: TestbedOverride;
  private readonly onDecision?: (decision: GuardDecision) => void;

  constructor(scope: Scope, options: GuardOptions = {}) {
    this.scope = scope;
    this.testbed = options.testbed;
    this.resolver = options.resolver ?? systemResolver;
    this.onDecision = options.onDecision;
  }

  addBackend(rule: HostRule): void {
    if (!this.scope.backends.some((existing) => existing.host === rule.host && existing.pathPrefix === rule.pathPrefix)) {
      this.scope.backends.push(rule);
    }
  }

  async approve(rawUrl: string, method = "GET"): Promise<Approved> {
    const upper = method.toUpperCase();
    try {
      const approved = await this.check(rawUrl, upper);
      this.onDecision?.({ url: rawUrl, method: upper, allowed: true, address: approved.address });
      return approved;
    } catch (error) {
      const reason = error instanceof ScopeError ? error.reason : "error";
      this.onDecision?.({ url: rawUrl, method: upper, allowed: false, reason });
      throw error;
    }
  }

  private async check(rawUrl: string, method: string): Promise<Approved> {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      throw new ScopeError("bad-url", rawUrl);
    }

    if (url.protocol !== "https:" && url.protocol !== "http:") throw new ScopeError("scheme", rawUrl);
    if (url.username || url.password) throw new ScopeError("credentials", rawUrl);

    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const testbedAddress = this.testbed?.hosts.get(host);

    if (url.port && !testbedAddress) throw new ScopeError("port", rawUrl);
    if (url.port && testbedAddress && !this.testbed?.ports.includes(Number(url.port))) {
      throw new ScopeError("port", rawUrl);
    }

    if (isIpLiteral(host)) throw new ScopeError("host-out-of-scope", rawUrl, "IP addresses are never in scope");

    const inVerified = hostMatches(host, this.scope.verifiedHost, this.scope.includeSubdomains);
    const backend = this.scope.backends.find((rule) => hostMatches(host, rule.host, false));
    if (!inVerified && !backend) throw new ScopeError("host-out-of-scope", rawUrl);
    if (!inVerified && backend?.pathPrefix && !url.pathname.startsWith(backend.pathPrefix)) {
      throw new ScopeError("path-out-of-scope", rawUrl);
    }

    if (!readMethods.has(method)) {
      const allowedPost =
        method === "POST" &&
        this.scope.readOnlyPosts.some(
          (rule) => hostMatches(host, rule.host, false) && rule.pathPattern.test(url.pathname + url.search)
        );
      if (!allowedPost) throw new ScopeError("method", `${method} ${rawUrl}`);
    }

    if (testbedAddress) return { url, address: testbedAddress, family: testbedAddress.includes(":") ? 6 : 4 };

    let addresses: string[];
    try {
      addresses = await this.resolver(host);
    } catch {
      throw new ScopeError("dns-failure", rawUrl);
    }
    if (addresses.length === 0) throw new ScopeError("dns-failure", rawUrl);

    for (const address of addresses) {
      const verdict = classifyAddress(address);
      if (!verdict.allowed) throw new ScopeError("internal-address", rawUrl, `${address} is ${verdict.range}`);
    }

    const address = addresses[0] as string;
    return { url, address, family: address.includes(":") ? 6 : 4 };
  }
}
