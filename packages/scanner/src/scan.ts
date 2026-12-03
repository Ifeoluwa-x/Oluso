import { loadCatalogue } from "@oluso/catalogue";
import { GuardedHttpClient, RateLimiter, ScopeGuard } from "@oluso/scope-guard";
import { checkApiRoutes, checkBuckets, checkCors, checkCrossAccount, checkFirebase, checkTables, discoverOpenApiTables, type ActiveContext } from "./active.ts";
import { browserCrawl, httpCrawl } from "./crawl.ts";
import { allCode, findApiPaths, findBuckets, findCollections, findFirebase, findSupabase, findTables } from "./extract.ts";
import { checkCookies, checkEnvFiles, checkErrorPages, checkGitFolder, checkHeaders, checkSecrets, checkSourceMaps, type PassiveContext } from "./passive.ts";
import type { ManualReview, RawFinding, ScanOptions, ScanResult } from "./types.ts";

export async function scan(options: ScanOptions): Promise<ScanResult> {
  const started = Date.now();
  const start = new URL(options.url);
  const origin = start.origin;
  const disabled = new Set(options.disabledChecks ?? []);
  const enabled = (checkId: string) => !disabled.has(checkId);
  const terms = loadCatalogue().personalDataTerms;
  const progress = options.onProgress ?? (() => undefined);

  const guard = new ScopeGuard(
    { verifiedHost: options.verifiedHost, includeSubdomains: options.includeSubdomains ?? false, backends: [], readOnlyPosts: [] },
    { testbed: options.testbed, onDecision: options.onDecision }
  );
  const rate = options.requestsPerSecond ?? 5;
  const client = new GuardedHttpClient(guard, { limiter: new RateLimiter(rate, Math.max(5, rate)) });

  const findings: RawFinding[] = [];
  const manualReview: ManualReview[] = [];
  const notes: string[] = [];

  try {
    progress("crawl", origin);
    const crawlOptions = { maxPages: options.maxPages ?? 10, chromePath: options.chromePath };
    const crawl = options.crawler === "http" ? await httpCrawl(client, start.toString(), crawlOptions) : await browserCrawl(client, start.toString(), crawlOptions);
    const code = allCode(crawl);
    const observed = crawl.requests.map((request) => request.url);

    progress("passive", `${crawl.scripts.length} scripts`);
    const passive: PassiveContext = { crawl, client, origin, enabled };
    const apiPaths = findApiPaths(code, observed, origin);
    const passiveFindings = [
      ...checkSecrets(crawl),
      ...(await checkSourceMaps(passive)),
      ...(await checkEnvFiles(passive)),
      ...(await checkGitFolder(passive)),
      ...checkHeaders(crawl),
      ...checkCookies(crawl),
      ...(await checkErrorPages(passive, apiPaths))
    ];
    findings.push(...passiveFindings.filter((finding) => enabled(finding.checkId)));

    const active: ActiveContext = { client, guard, origin, terms, enabled, findings, manualReview, notes };
    const supabase = findSupabase(code, observed);
    const firebase = findFirebase(code);
    let backend = "none";

    progress("backend", supabase ? "supabase" : firebase ? "firebase" : "none");
    if (supabase) {
      backend = "supabase";
      guard.addBackend({ host: supabase.host });
      guard.scope.readOnlyPosts.push({ host: supabase.host, pathPattern: /^\/storage\/v1\/object\/list\/[^/]+$/ });
      if (options.testAccounts) {
        guard.scope.readOnlyPosts.push({ host: supabase.host, pathPattern: /^\/auth\/v1\/token\?grant_type=password$/ });
      }
      const tables = [...new Set([...findTables(code), ...(await discoverOpenApiTables(active, supabase))])];
      notes.push(`Found a Supabase project at ${supabase.host} with ${tables.length} tables referenced.`);
      const { exposed, publicCatalogue } = await checkTables(active, supabase, tables);
      const privateTables = tables.filter((table) => !exposed.has(table) && !publicCatalogue.has(table));
      await checkBuckets(active, supabase, findBuckets(code));
      if (options.testAccounts) {
        progress("cross-account", `${privateTables.length} tables`);
        await checkCrossAccount(active, supabase, privateTables, options.testAccounts);
      } else if (enabled("C14")) {
        notes.push("No test accounts were given, so the two-account test (C14) did not run.");
      }
    } else if (firebase) {
      backend = "firebase";
      const firestoreBase = options.firestoreBase ?? "https://firestore.googleapis.com";
      if (firebase.databaseURL) guard.addBackend({ host: new URL(firebase.databaseURL).hostname });
      if (firebase.projectId) {
        guard.addBackend({ host: new URL(firestoreBase).hostname, pathPrefix: `/v1/projects/${firebase.projectId}/` });
      }
      await checkFirebase(active, firebase, findCollections(code), firestoreBase);
      if (options.testAccounts && enabled("C14")) {
        manualReview.push({ checkId: "C14", resource: "firebase", note: "The two-account test is automated for Supabase only. Check Firebase security rules by hand." });
      }
    } else {
      notes.push("No Supabase or Firebase backend was found in the site's code, so only the website checks ran.");
    }

    await checkApiRoutes(active, apiPaths);
    await checkCors(active, apiPaths);

    progress("done", `${findings.length} findings`);
    return {
      url: start.toString(),
      findings: dedupe(findings),
      manualReview,
      notes,
      stats: {
        pages: crawl.pages.length,
        scripts: crawl.scripts.length,
        requests: client.requestCount,
        blocked: crawl.blocked.length,
        durationMs: Date.now() - started,
        backend
      }
    };
  } finally {
    await client.close();
  }
}

function dedupe(findings: RawFinding[]): RawFinding[] {
  const seen = new Map<string, RawFinding>();
  for (const finding of findings) {
    const key = `${finding.checkId}|${finding.resource}`;
    if (!seen.has(key)) seen.set(key, finding);
  }
  return [...seen.values()];
}
