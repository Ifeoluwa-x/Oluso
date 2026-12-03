import { GuardedHttpClient, ScopeGuard, verificationFilePath, verifyOwnership } from "@oluso/scope-guard";
import { selectApps, testbedHosts, verificationToken } from "@oluso/testbed";
import type { Config } from "./config.ts";
import type { Verifier } from "./context.ts";

export function testbedOverride(config: Config) {
  return { hosts: testbedHosts(selectApps()), ports: [config.TESTBED_PORT] };
}

export function createVerifier(config: Config): Verifier {
  if (config.OLUSO_TESTBED !== "1") return (method, hostname, token) => verifyOwnership(method, hostname, token);
  const testbed = testbedOverride(config);
  return async (method, hostname, token) => {
    const appId = /^([a-z0-9-]+)\.oluso\.test$/.exec(hostname)?.[1];
    if (!appId) return verifyOwnership(method, hostname, token);
    if (method !== "file") return false;
    const guard = new ScopeGuard({ verifiedHost: hostname, includeSubdomains: false, backends: [], readOnlyPosts: [] }, { testbed });
    const client = new GuardedHttpClient(guard);
    try {
      const response = await client.fetch(`http://${hostname}:${config.TESTBED_PORT}${verificationFilePath}`, { followRedirects: false });
      const body = response.status === 200 ? response.body.trim() : "";
      return body === token || body === verificationToken(appId);
    } finally {
      await client.close();
    }
  };
}
