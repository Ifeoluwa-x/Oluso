import { detectPersonalData } from "@oluso/catalogue";
import type { GuardedHttpClient, HttpResponse, ScopeGuard } from "@oluso/scope-guard";
import {
  decodeJwtPayload,
  fieldsOf,
  ownershipColumns,
  parseJsonRows,
  supabaseHeaders,
  type FirebaseConfig,
  type SupabaseConfig
} from "./extract.ts";
import type { ManualReview, RawFinding, TestAccount } from "./types.ts";

export type ActiveContext = {
  client: GuardedHttpClient;
  guard: ScopeGuard;
  origin: string;
  terms: string[];
  enabled: (checkId: string) => boolean;
  findings: RawFinding[];
  manualReview: ManualReview[];
  notes: string[];
};

async function tryFetch(client: GuardedHttpClient, url: string, init: Parameters<GuardedHttpClient["fetch"]>[1] = {}): Promise<HttpResponse | null> {
  try {
    return await client.fetch(url, init);
  } catch {
    return null;
  }
}

const sensitiveFieldNames = /(password|passwd|secret|token|api_?key|salary|balance|card|iban|bvn|nin)/i;

function sensitivity(rows: Record<string, unknown>[], terms: string[]) {
  const fields = fieldsOf(rows);
  const personal = detectPersonalData(fields, terms);
  const secretFields = fields.filter((field) => sensitiveFieldNames.test(field) && !personal.includes(field));
  const owner = fields.find((field) => ownershipColumns.test(field));
  return { fields, personal: [...personal, ...secretFields], owner };
}

const distinct = (rows: Record<string, unknown>[], column: string) =>
  new Set(rows.map((row) => row[column]).filter((value) => value !== null && value !== undefined).map(String));

export async function discoverOpenApiTables(ctx: ActiveContext, supabase: SupabaseConfig): Promise<string[]> {
  const response = await tryFetch(ctx.client, `${supabase.url}/rest/v1/`, { headers: supabaseHeaders(supabase.key) });
  if (!response || response.status !== 200) return [];
  try {
    const spec = JSON.parse(response.body) as { paths?: Record<string, unknown> };
    return Object.keys(spec.paths ?? {})
      .map((path) => path.replace(/^\//, ""))
      .filter((name) => /^[A-Za-z0-9_]+$/.test(name) && !name.startsWith("rpc"));
  } catch {
    return [];
  }
}

export type TableExposure = { exposed: Set<string>; publicCatalogue: Set<string> };

export async function checkTables(ctx: ActiveContext, supabase: SupabaseConfig, tables: string[]): Promise<TableExposure> {
  const exposed = new Set<string>();
  const publicCatalogue = new Set<string>();
  for (const table of tables) {
    const response = await tryFetch(ctx.client, `${supabase.url}/rest/v1/${table}?select=*&limit=20`, {
      headers: supabaseHeaders(supabase.key)
    });
    if (!response || response.status !== 200) continue;
    const rows = parseJsonRows(response.body);
    if (!rows || rows.length === 0) continue;
    const { personal, owner, fields } = sensitivity(rows, ctx.terms);
    if (personal.length === 0 && !owner) {
      ctx.notes.push(`Table ${table} is publicly readable but holds no personal or user-owned data (${fields.slice(0, 5).join(", ")}).`);
      publicCatalogue.add(table);
      continue;
    }
    exposed.add(table);
    if (ctx.enabled("C09")) {
      ctx.findings.push({
        checkId: "C09",
        resource: table,
        confidence: "confirmed",
        evidence: `Anyone can read the ${table} table without logging in. A sample request returned ${rows.length} rows with the fields ${fields.join(", ")}.`,
        personalDataFields: personal
      });
    }
    const owners = owner ? distinct(rows, owner) : new Set<string>();
    if (ctx.enabled("C10") && owners.size >= 2) {
      ctx.findings.push({
        checkId: "C10",
        resource: table,
        confidence: "likely",
        evidence: `The ${table} table shows records from ${owners.size} different users to a visitor who is not logged in, which usually means row-level security is off and writes are open too. Oluso did not try to write, so this is marked as likely.`,
        personalDataFields: personal
      });
    }
  }
  return { exposed, publicCatalogue };
}

export async function checkBuckets(ctx: ActiveContext, supabase: SupabaseConfig, buckets: string[]): Promise<void> {
  if (!ctx.enabled("C11")) return;
  for (const bucket of buckets) {
    const response = await tryFetch(ctx.client, `${supabase.url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: "POST",
      headers: { ...supabaseHeaders(supabase.key), "content-type": "application/json" },
      body: JSON.stringify({ prefix: "", limit: 20, offset: 0 })
    });
    if (!response || response.status !== 200) continue;
    const files = parseJsonRows(response.body);
    if (!files || files.length === 0 || !files.some((file) => typeof file.name === "string")) continue;
    ctx.findings.push({
      checkId: "C11",
      resource: bucket,
      confidence: "confirmed",
      evidence: `Anyone can list the files in the ${bucket} storage bucket. The first page listed ${files.length} files.`,
      personalDataFields: []
    });
  }
}

type Session = { id: string; token: string; label: string };

async function signIn(ctx: ActiveContext, supabase: SupabaseConfig, account: TestAccount, label: string): Promise<Session | null> {
  const response = await tryFetch(ctx.client, `${supabase.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: supabase.key, "content-type": "application/json" },
    body: JSON.stringify({ email: account.email, password: account.password })
  });
  if (!response || response.status !== 200) return null;
  try {
    const body = JSON.parse(response.body) as { access_token?: string; user?: { id?: string } };
    if (!body.access_token) return null;
    const id = body.user?.id ?? String(decodeJwtPayload(body.access_token)?.sub ?? "");
    return id ? { id, token: body.access_token, label } : null;
  } catch {
    return null;
  }
}

export async function checkCrossAccount(
  ctx: ActiveContext,
  supabase: SupabaseConfig,
  tables: string[],
  accounts: [TestAccount, TestAccount]
): Promise<void> {
  if (!ctx.enabled("C14")) return;
  const a = await signIn(ctx, supabase, accounts[0], "A");
  const b = await signIn(ctx, supabase, accounts[1], "B");
  if (!a || !b) {
    ctx.notes.push("The two-account test was skipped because one or both test accounts could not log in.");
    return;
  }
  if (a.id === b.id) {
    ctx.notes.push("The two-account test was skipped because both test accounts belong to the same user.");
    return;
  }

  for (const table of tables) {
    let reported = false;
    for (const [reader, other] of [[a, b], [b, a]] as const) {
      if (reported) break;
      const response = await tryFetch(ctx.client, `${supabase.url}/rest/v1/${table}?select=*&limit=50`, {
        headers: supabaseHeaders(supabase.key, reader.token)
      });
      if (!response || response.status !== 200) continue;
      const rows = parseJsonRows(response.body);
      if (!rows || rows.length === 0) continue;
      const { personal, owner } = sensitivity(rows, ctx.terms);
      if (!owner) {
        if (reader.label === "A") {
          ctx.manualReview.push({
            checkId: "C14",
            resource: table,
            note: `Test account A can read ${rows.length} rows from ${table}, but the table has no ownership column, so Oluso cannot tell whose rows they are.`
          });
        }
        break;
      }
      const foreign = rows.filter((row) => row[owner] !== null && row[owner] !== undefined && String(row[owner]) !== reader.id);
      if (foreign.length === 0) continue;
      const fromOther = foreign.filter((row) => String(row[owner]) === other.id).length;
      ctx.findings.push({
        checkId: "C14",
        resource: table,
        confidence: "confirmed",
        evidence:
          fromOther > 0
            ? `While logged in as test account ${reader.label}, Oluso could read ${fromOther} ${table} records that belong to test account ${other.label}.`
            : `While logged in as test account ${reader.label}, Oluso could read ${foreign.length} ${table} records that belong to other users.`,
        personalDataFields: personal
      });
      reported = true;
    }
  }
}

export async function checkFirebase(
  ctx: ActiveContext,
  firebase: FirebaseConfig,
  collections: string[],
  firestoreBase: string
): Promise<void> {
  if (!ctx.enabled("C12")) return;
  if (firebase.databaseURL) {
    const base = firebase.databaseURL.replace(/\/$/, "");
    const root = await tryFetch(ctx.client, `${base}/.json?shallow=true`);
    if (root && root.status === 200) {
      let keys: string[] = [];
      try {
        const parsed = JSON.parse(root.body) as unknown;
        if (parsed && typeof parsed === "object") keys = Object.keys(parsed as object);
      } catch {
        keys = [];
      }
      if (keys.length > 0) {
        let personal: string[] = [];
        const sample = await tryFetch(ctx.client, `${base}/${encodeURIComponent(keys[0] as string)}.json?limitToFirst=5&orderBy=%22$key%22`);
        const rows = sample?.status === 200 ? parseJsonRows(sample.body) : null;
        if (rows) personal = sensitivity(rows, ctx.terms).personal;
        ctx.findings.push({
          checkId: "C12",
          resource: "rtdb",
          confidence: "confirmed",
          evidence: `The Firebase Realtime Database can be read without logging in. Top-level nodes: ${keys.slice(0, 8).join(", ")}.`,
          personalDataFields: personal
        });
      }
    }
  }
  if (firebase.projectId) {
    for (const collection of collections) {
      const url = `${firestoreBase.replace(/\/$/, "")}/v1/projects/${firebase.projectId}/databases/(default)/documents/${collection}?pageSize=5`;
      const response = await tryFetch(ctx.client, url);
      if (!response || response.status !== 200) continue;
      try {
        const body = JSON.parse(response.body) as { documents?: { fields?: Record<string, unknown> }[] };
        const documents = body.documents ?? [];
        if (documents.length === 0) continue;
        const rows = documents.map((doc) => doc.fields ?? {});
        ctx.findings.push({
          checkId: "C12",
          resource: `firestore:${collection}`,
          confidence: "confirmed",
          evidence: `The Firestore collection ${collection} can be read without logging in. A sample request returned ${documents.length} documents.`,
          personalDataFields: sensitivity(rows, ctx.terms).personal
        });
      } catch {
        continue;
      }
    }
  }
}

export async function checkApiRoutes(ctx: ActiveContext, paths: string[]): Promise<void> {
  if (!ctx.enabled("C13")) return;
  for (const path of paths) {
    const response = await tryFetch(ctx.client, `${ctx.origin}${path}`, { headers: { accept: "application/json" } });
    if (!response || response.status < 200 || response.status >= 300) continue;
    if (!/json/i.test(response.headers["content-type"] ?? "") && !/^\s*[[{]/.test(response.body)) continue;
    const rows = parseJsonRows(response.body);
    if (!rows || rows.length === 0) continue;
    const { personal, owner, fields } = sensitivity(rows, ctx.terms);
    if (personal.length === 0 && !owner) continue;
    ctx.findings.push({
      checkId: "C13",
      resource: path,
      confidence: "confirmed",
      evidence: `${path} returns ${rows.length} records to a visitor who is not logged in, with the fields ${fields.join(", ")}.`,
      personalDataFields: personal
    });
  }
}

export async function checkCors(ctx: ActiveContext, paths: string[]): Promise<void> {
  if (!ctx.enabled("C15")) return;
  const probeOrigin = "https://cors-probe.oluso.live";
  const targets = [...paths.slice(0, 8).map((path) => `${ctx.origin}${path}`), `${ctx.origin}/`];
  for (const url of targets) {
    for (const origin of [probeOrigin, "null"]) {
      const response = await tryFetch(ctx.client, url, { headers: { origin } });
      if (!response) continue;
      const allowOrigin = response.headers["access-control-allow-origin"];
      const credentials = /true/i.test(response.headers["access-control-allow-credentials"] ?? "");
      if (allowOrigin === origin && credentials) {
        ctx.findings.push({
          checkId: "C15",
          resource: "cors",
          confidence: "confirmed",
          evidence: `${new URL(url).pathname} accepts requests with cookies from ${origin === "null" ? "the null origin" : "any website"} (it echoed the Origin header and allowed credentials).`,
          personalDataFields: []
        });
        return;
      }
    }
  }
}
