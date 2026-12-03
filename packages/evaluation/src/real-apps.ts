import { readFileSync } from "node:fs";
import { scan } from "@oluso/scanner";
import { verifyOwnership } from "@oluso/scope-guard";
import { metrics, scoreApps, type Label } from "./score.ts";

export type RealApp = {
  appId: string;
  builder: "claude" | "lovable";
  url: string;
  domain: string;
  verificationToken: string;
  accounts?: [{ email: string; password: string }, { email: string; password: string }];
};

export async function runRealApps(appsFile: string, keyFile: string, log: (line: string) => void = () => undefined) {
  const apps = JSON.parse(readFileSync(appsFile, "utf8")) as RealApp[];
  const expected = JSON.parse(readFileSync(keyFile, "utf8")) as Label[];
  const found: Label[] = [];
  const skipped: string[] = [];
  for (const app of apps) {
    const verified = await verifyOwnership("file", app.domain, app.verificationToken).catch(() => false);
    if (!verified) {
      skipped.push(app.appId);
      log(`${app.appId}: skipped, ownership file not found at https://${app.domain}/.well-known/oluso-verify.txt`);
      continue;
    }
    const result = await scan({ url: app.url, verifiedHost: app.domain, testAccounts: app.accounts });
    for (const finding of result.findings) found.push({ app: app.appId, check: finding.checkId, resource: finding.resource });
    log(`${app.appId}: ${result.findings.length} findings`);
  }
  const scanned = apps.filter((app) => !skipped.includes(app.appId));
  const outcomes = scoreApps(scanned.map((a) => a.appId), expected.filter((e) => !skipped.includes(e.app)), found);
  const byBuilder = (builder: RealApp["builder"]) => {
    const ids = new Set(scanned.filter((a) => a.builder === builder).map((a) => a.appId));
    return metrics(outcomes.filter((o) => ids.has(o.app)));
  };
  return { scanned: scanned.length, skipped, outcomes, overall: metrics(outcomes), claude: byBuilder("claude"), lovable: byBuilder("lovable") };
}
