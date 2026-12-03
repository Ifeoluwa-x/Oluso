import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  GuardedHttpClient,
  ScopeError,
  ScopeGuard,
  classifyAddress,
  normaliseDomain,
  verifyByDns,
  verifyByFile,
  type Scope
} from "../src/index.ts";
import { attackCases, attackScope } from "../src/attack-cases.ts";

const scope = attackScope;

describe("scope guard attack suite", () => {
  it("has at least 50 attack cases", () => {
    expect(attackCases.length).toBeGreaterThanOrEqual(50);
  });

  for (const attack of attackCases) {
    it(`blocks: ${attack.name}`, async () => {
      const guard = new ScopeGuard(scope(), { resolver: async () => attack.resolvesTo ?? ["93.184.216.34"] });
      await expect(guard.approve(attack.url, attack.method ?? "GET")).rejects.toBeInstanceOf(ScopeError);
    });
  }
});

describe("scope guard allowed requests", () => {
  const guard = new ScopeGuard(scope(), { resolver: async () => ["93.184.216.34"] });

  it("allows GET on the verified host", async () => {
    await expect(guard.approve("https://myapp.com/index.html")).resolves.toMatchObject({ address: "93.184.216.34" });
  });

  it("allows GET on a backend found in the app's code", async () => {
    await expect(guard.approve("https://abc.supabase.co/rest/v1/orders?select=*")).resolves.toBeTruthy();
  });

  it("allows the sign-in POST and storage list POST only", async () => {
    await expect(guard.approve("https://abc.supabase.co/auth/v1/token?grant_type=password", "POST")).resolves.toBeTruthy();
    await expect(guard.approve("https://abc.supabase.co/storage/v1/object/list/avatars", "POST")).resolves.toBeTruthy();
  });

  it("allows firestore only under the app's project", async () => {
    await expect(
      guard.approve("https://firestore.googleapis.com/v1/projects/myproj/databases/(default)/documents/orders")
    ).resolves.toBeTruthy();
  });

  it("allows subdomains only when verified by DNS", async () => {
    const dnsGuard = new ScopeGuard({ ...scope(), includeSubdomains: true }, { resolver: async () => ["93.184.216.34"] });
    await expect(dnsGuard.approve("https://www.myapp.com/")).resolves.toBeTruthy();
  });

  it("reports every decision", async () => {
    const decisions: boolean[] = [];
    const watched = new ScopeGuard(scope(), {
      resolver: async () => ["93.184.216.34"],
      onDecision: (decision) => decisions.push(decision.allowed)
    });
    await watched.approve("https://myapp.com/");
    await watched.approve("https://evil.net/").catch(() => undefined);
    expect(decisions).toEqual([true, false]);
  });
});

describe("address classification", () => {
  it.each([
    ["8.8.8.8", true],
    ["2606:4700:4700::1111", true],
    ["127.0.0.1", false],
    ["10.0.0.1", false],
    ["169.254.169.254", false],
    ["::ffff:10.0.0.1", false],
    ["fc00::1", false]
  ])("%s allowed=%s", (address, allowed) => {
    expect(classifyAddress(address).allowed).toBe(allowed);
  });
});

describe("domain normalisation", () => {
  it("cleans a pasted URL", () => {
    expect(normaliseDomain(" https://MyApp.com/path?x=1 ")).toBe("myapp.com");
  });

  it.each(["127.0.0.1", "localhost", "router.local", "db.internal", "intranet", "a..b.com", "user@myapp.com", "-bad.com"])(
    "rejects %s",
    (input) => {
      expect(() => normaliseDomain(input)).toThrow();
    }
  );
});

describe("guarded HTTP client against a local server", () => {
  let server: Server;
  let port = 0;

  beforeAll(async () => {
    server = createServer((req, res) => {
      if (req.url === "/redirect-internal") {
        res.writeHead(302, { location: "http://127.0.0.1/secret" });
        res.end();
      } else if (req.url === "/redirect-same") {
        res.writeHead(302, { location: "/final" });
        res.end();
      } else if (req.url === "/.well-known/oluso-verify.txt") {
        res.end("oluso-token-123\n");
      } else {
        res.writeHead(200, { "set-cookie": ["a=1", "b=2"], "content-type": "text/plain" });
        res.end(`path ${req.url} host ${req.headers.host}`);
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const testbed = () => ({ hosts: new Map([["app.oluso.test", "127.0.0.1"]]), ports: [port] });
  const localScope = (): Scope => ({ verifiedHost: "app.oluso.test", includeSubdomains: false, backends: [], readOnlyPosts: [] });

  it("pins the connection to the approved address and keeps the Host header", async () => {
    const client = new GuardedHttpClient(new ScopeGuard(localScope(), { testbed: testbed() }));
    const response = await client.fetch(`http://app.oluso.test:${port}/hello`);
    expect(response.status).toBe(200);
    expect(response.body).toContain(`host app.oluso.test:${port}`);
    expect(response.setCookies).toEqual(["a=1", "b=2"]);
    await client.close();
  });

  it("follows same-host redirects but blocks a redirect to an internal address", async () => {
    const client = new GuardedHttpClient(new ScopeGuard(localScope(), { testbed: testbed() }));
    const ok = await client.fetch(`http://app.oluso.test:${port}/redirect-same`);
    expect(ok.body).toContain("/final");
    await expect(client.fetch(`http://app.oluso.test:${port}/redirect-internal`)).rejects.toBeInstanceOf(ScopeError);
    await client.close();
  });

  it("blocks loopback when the testbed override is off", async () => {
    const guard = new ScopeGuard(localScope(), { resolver: async () => ["127.0.0.1"] });
    await expect(guard.approve(`http://app.oluso.test/`)).rejects.toMatchObject({ reason: "internal-address" });
  });

  it("verifies ownership by file", async () => {
    await expect(verifyByFile("app.oluso.test", "oluso-token-123", { testbed: testbed() }, "http")).resolves.toBe(true);
    await expect(verifyByFile("app.oluso.test", "oluso-wrong", { testbed: testbed() }, "http")).resolves.toBe(false);
  });

  it("verifies ownership by DNS TXT record", async () => {
    const txt = async (name: string) => (name === "_oluso-verify.myapp.com" ? [["oluso-", "abc"]] : []);
    await expect(verifyByDns("myapp.com", "oluso-abc", txt)).resolves.toBe(true);
    await expect(verifyByDns("myapp.com", "oluso-xyz", txt)).resolves.toBe(false);
  });
});
