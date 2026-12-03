import { randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import pg from "pg";
import type { AppSpec } from "./variants.ts";
import { has } from "./variants.ts";
import { dbNameFor, withDatabase } from "./database.ts";
import { keysFor } from "./keys.ts";
import { signJwt, verifyJwt } from "./jwt.ts";
import { bundle, bundleName, envFile, indexHtml, sourceMap, type Endpoints } from "./frontend.ts";
import { hashPassword, usersFor } from "./users.ts";
import { fakeRows } from "./fake-data.ts";

export type GatewayConfig = { adminUrl: string; port: number; apps: AppSpec[] };

export const siteHost = (appId: string) => `${appId}.oluso.test`;
export const supabaseHost = (appId: string) => `${appId}.supabase.test`;
export const rtdbHost = (appId: string) => `${appId}.firebaseio.test`;
export const firestoreHost = "firestore.oluso.test";

export function endpointsFor(appId: string, port: number): Endpoints {
  const p = port === 80 ? "" : `:${port}`;
  return {
    site: `http://${siteHost(appId)}${p}`,
    supabase: `http://${supabaseHost(appId)}${p}`,
    rtdb: `http://${rtdbHost(appId)}${p}`,
    firestore: `http://${firestoreHost}${p}`
  };
}

export const verificationToken = (appId: string) => `oluso-testbed-${appId}`;

type Role = "anon" | "authenticated" | "service_role";

export function createGateway(config: GatewayConfig) {
  const apps = new Map(config.apps.map((app) => [app.appId, app]));
  const pools = new Map<string, pg.Pool>();
  const pool = (app: AppSpec) => {
    let existing = pools.get(app.appId);
    if (!existing) {
      existing = new pg.Pool({ connectionString: withDatabase(config.adminUrl, dbNameFor(app.appId)), max: 4 });
      pools.set(app.appId, existing);
    }
    return existing;
  };

  const hono = new Hono();

  hono.all("*", async (c) => {
    const host = (c.req.header("host") ?? "").split(":")[0]?.toLowerCase() ?? "";
    if (host === firestoreHost) return firestore(c);
    const match = /^([a-z0-9-]+)\.(oluso|supabase|firebaseio)\.test$/.exec(host);
    const app = match ? apps.get(match[1] as string) : undefined;
    if (!match || !app) return c.text("Unknown host", 404);
    if (match[2] === "oluso") return site(c, app);
    if (match[2] === "supabase" && app.template.backend === "supabase") return supabase(c, app);
    if (match[2] === "firebaseio" && app.template.backend === "firebase") return rtdb(c, app);
    return c.text("Unknown host", 404);
  });

  function site(c: Context, app: AppSpec) {
    const ep = endpointsFor(app.appId, config.port);
    const path = new URL(c.req.url).pathname;
    const securityHeaders: Record<string, string> = has(app, "headers")
      ? {}
      : {
          "content-security-policy": "default-src 'self'; connect-src 'self' http://*.test:*; frame-ancestors 'none'",
          "strict-transport-security": "max-age=31536000; includeSubDomains",
          "x-content-type-options": "nosniff",
          "referrer-policy": "strict-origin-when-cross-origin"
        };
    const spa = () => {
      const response = c.html(indexHtml(app), 200, securityHeaders);
      const session = randomBytes(12).toString("hex");
      response.headers.append(
        "set-cookie",
        has(app, "cookie") ? `app_session=${session}; Path=/` : `app_session=${session}; Path=/; HttpOnly; Secure; SameSite=Lax`
      );
      response.headers.append("set-cookie", "theme=light; Path=/; Secure; SameSite=Lax");
      return response;
    };

    if (path === "/.well-known/oluso-verify.txt") return c.text(`${verificationToken(app.appId)}\n`);
    if (path === `/assets/${bundleName(app)}`) {
      return c.body(bundle(app, ep), 200, { "content-type": "application/javascript; charset=utf-8", ...securityHeaders });
    }
    if (path === `/assets/${bundleName(app)}.map` && has(app, "source_maps")) {
      return c.body(sourceMap(app), 200, { "content-type": "application/json" });
    }
    if ((path === "/.env" || path === "/.env.local") && has(app, "env")) return c.text(envFile(app, ep));
    if (path === "/.git/HEAD" && has(app, "git")) return c.text("ref: refs/heads/main\n");
    if (path === "/.git/config" && has(app, "git")) {
      return c.text(`[core]\n\trepositoryformatversion = 0\n[remote "origin"]\n\turl = https://github.com/example/${app.template.id}.git\n`);
    }
    if (path.startsWith("/api/")) return api(c, app, path);
    return spa();
  }

  async function api(c: Context, app: AppSpec, path: string) {
    const origin = c.req.header("origin");
    const cors: Record<string, string> = {};
    if (origin) {
      if (has(app, "cors")) {
        cors["access-control-allow-origin"] = origin;
        cors["access-control-allow-credentials"] = "true";
      } else {
        cors["access-control-allow-origin"] = endpointsFor(app.appId, config.port).site;
        cors["vary"] = "Origin";
      }
    }
    if (c.req.method === "OPTIONS") return c.body(null, 204, { ...cors, "access-control-allow-methods": "GET" });

    const failure = (detail: string) =>
      has(app, "errors")
        ? c.text(
            `Error: ${detail}\n    at Object.<anonymous> (/app/server/routes${path}.js:42:13)\n    at Layer.handle [as handle_request] (/app/node_modules/express/lib/router/layer.js:95:5)\n    at next (/app/node_modules/express/lib/router/route.js:149:13)`,
            500,
            cors
          )
        : c.json({ error: "Something went wrong" }, detail.startsWith("not found") ? 404 : 400, cors);

    const users = usersFor(app.appId);
    const [publicTable, privateTable] =
      app.template.backend === "supabase"
        ? [app.template.tables[0], app.template.tables[1]]
        : [undefined, app.template.tables[0]];

    if (path === app.template.publicApi) {
      const rows = publicTable ? fakeRows(publicTable, [], 0, app.appId) : [{ id: 1, name: "Sunday service" }];
      return c.json(rows, 200, cors);
    }
    if (path === app.template.privateApi && privateTable) {
      const id = c.req.query("id");
      if (id !== undefined && !/^\d+$/.test(id)) return failure(`invalid input syntax for type integer: "${id}"`);
      const rows = fakeRows(privateTable, users.map((user) => user.id), 3, app.appId);
      if (has(app, "api_unauth")) return c.json(rows, 200, cors);
      const token = (c.req.header("authorization") ?? "").replace(/^Bearer\s+/i, "");
      const claims = token ? verifyJwt(token, keysFor(app).jwtSecret) : null;
      if (!claims?.sub) return c.json({ error: "Unauthorised" }, 401, cors);
      return c.json(rows.filter((row) => row.user_id === claims.sub), 200, cors);
    }
    return failure(`not found: ${path}`);
  }

  function roleFromRequest(c: Context, app: AppSpec): { role: Role; claims: Record<string, unknown> } | null {
    const keys = keysFor(app);
    const apikey = c.req.header("apikey") ?? "";
    const bearer = (c.req.header("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const roleOfKey = (key: string): Role | null => {
      if (key === keys.publicKey) return "anon";
      if (key === keys.secretKey) return "service_role";
      return null;
    };
    const apiRole = roleOfKey(apikey);
    if (!apiRole) return null;
    if (bearer && bearer !== apikey) {
      const claims = verifyJwt(bearer, keys.jwtSecret);
      if (!claims) return null;
      const role = claims.role === "service_role" ? "service_role" : claims.role === "authenticated" ? "authenticated" : "anon";
      return { role, claims };
    }
    return { role: apiRole, claims: { role: apiRole } };
  }

  async function supabase(c: Context, app: AppSpec) {
    const url = new URL(c.req.url);
    const path = url.pathname;
    const keys = keysFor(app);
    const auth = roleFromRequest(c, app);
    if (!auth) return c.json({ message: "Invalid API key" }, 401);

    if (path === "/auth/v1/token" && c.req.method === "POST" && url.searchParams.get("grant_type") === "password") {
      const body = (await c.req.json().catch(() => ({}))) as { email?: string; password?: string };
      const user = usersFor(app.appId).find((u) => u.email === body.email && hashPassword(u.password) === hashPassword(body.password ?? ""));
      if (!user) return c.json({ error: "invalid_grant", error_description: "Invalid login credentials" }, 400);
      const now = Math.floor(Date.now() / 1000);
      const access = signJwt({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", iat: now, exp: now + 3600 }, keys.jwtSecret);
      return c.json({ access_token: access, token_type: "bearer", expires_in: 3600, user: { id: user.id, email: user.email } });
    }

    if (path.startsWith("/storage/v1/")) return storage(c, app, path, auth.role);

    const rest = /^\/rest\/v1\/([a-z_][a-z0-9_]*)$/.exec(path);
    if (path === "/rest/v1/" || path === "/rest/v1") {
      const paths = Object.fromEntries(app.template.tables.map((table) => [`/${table.name}`, { get: {} }]));
      return c.json({ swagger: "2.0", paths });
    }
    if (!rest) return c.json({ message: "Not found" }, 404);
    const table = rest[1] as string;
    if (!app.template.tables.some((t) => t.name === table)) {
      return c.json({ code: "42P01", message: `relation "public.${table}" does not exist` }, 404);
    }
    return restQuery(c, app, table, auth.role, auth.claims, url.searchParams);
  }

  async function restQuery(c: Context, app: AppSpec, table: string, role: Role, claims: Record<string, unknown>, params: URLSearchParams) {
    const spec = app.template.tables.find((t) => t.name === table);
    const columns = Object.keys(spec?.columns ?? {});
    const select = (params.get("select") ?? "*").split(",").map((s) => s.trim()).filter(Boolean);
    if (!select.every((col) => col === "*" || columns.includes(col))) return c.json({ code: "42703", message: "column does not exist" }, 400);
    const filters: string[] = [];
    const filterValues: unknown[] = [];
    for (const [key, value] of params) {
      if (["select", "limit", "offset", "order"].includes(key)) continue;
      if (!columns.includes(key)) return c.json({ code: "42703", message: `column ${table}.${key} does not exist` }, 400);
      const eq = /^eq\.(.*)$/.exec(value);
      if (!eq) return c.json({ code: "PGRST100", message: "only eq filters are supported in the testbed" }, 400);
      filterValues.push(eq[1]);
      filters.push(`"${key}"::text = $${filterValues.length}`);
    }
    const where = filters.length ? `where ${filters.join(" and ")}` : "";
    const limit = Math.min(Number(params.get("limit") ?? 1000) || 1000, 1000);
    const columnSql = select.includes("*") ? "*" : select.map((col) => `"${col}"`).join(", ");
    const method = c.req.method;
    const client = await pool(app).connect();
    try {
      await client.query("begin");
      await client.query(`set local role ${role}`);
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      let result: pg.QueryResult;
      if (method === "GET" || method === "HEAD") {
        result = await client.query(`select ${columnSql} from public."${table}" ${where} limit ${limit}`, filterValues);
      } else if (method === "POST") {
        const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return c.json({ message: "invalid body" }, 400);
        const keysList = Object.keys(body).filter((key) => columns.includes(key));
        const placeholders = keysList.map((_, i) => `$${i + 1}`);
        result = await client.query(
          `insert into public."${table}" (${keysList.map((k) => `"${k}"`).join(", ")}) values (${placeholders.join(", ")}) returning *`,
          keysList.map((key) => body[key])
        );
      } else if (method === "DELETE") {
        if (!filters.length) return c.json({ message: "DELETE requires a filter" }, 400);
        result = await client.query(`delete from public."${table}" ${where} returning *`, filterValues);
      } else {
        await client.query("rollback");
        return c.json({ message: "method not supported in the testbed" }, 405);
      }
      await client.query("commit");
      return c.json(result.rows, method === "POST" ? 201 : 200);
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      const code = (error as { code?: string }).code;
      if (code === "42501") return c.json({ code, message: `permission denied for table ${table}` }, 401);
      if (code === "42P01") return c.json({ code, message: `relation does not exist` }, 404);
      return c.json({ code: code ?? "XX000", message: (error as Error).message }, 400);
    } finally {
      client.release();
    }
  }

  function storage(c: Context, app: AppSpec, path: string, role: Role) {
    const bucket = app.template.bucket;
    const open = has(app, "bucket");
    const files = [
      { name: "photo-1.jpg", id: "1", metadata: { size: 18234, mimetype: "image/jpeg" } },
      { name: "id-card-chidi-okafor.jpg", id: "2", metadata: { size: 40211, mimetype: "image/jpeg" } }
    ];
    if (path === "/storage/v1/bucket") {
      const all = [
        { id: bucket, name: bucket, public: open },
        { id: "private-docs", name: "private-docs", public: false }
      ];
      return c.json(role === "service_role" ? all : []);
    }
    const list = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(path);
    if (list && c.req.method === "POST") {
      if (role === "service_role" || (open && list[1] === bucket)) return c.json(files);
      return c.json([]);
    }
    const object = /^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/.exec(path);
    if (object) {
      if (open && object[1] === bucket && files.some((f) => f.name === object[2])) return c.body("JPEGDATA", 200, { "content-type": "image/jpeg" });
      return c.json({ statusCode: "404", error: "Bucket not found", message: "Bucket not found" }, 400);
    }
    return c.json({ error: "not found" }, 404);
  }

  function firebaseData(app: AppSpec) {
    const users = usersFor(app.appId).map((user) => user.id);
    return Object.fromEntries(app.template.tables.map((table) => [table.name, fakeRows(table, users, 3, app.appId)]));
  }

  function rtdb(c: Context, app: AppSpec) {
    if (!has(app, "rtdb_open")) return c.json({ error: "Permission denied" }, 401);
    const url = new URL(c.req.url);
    const data = firebaseData(app);
    if (url.pathname === "/.json") {
      if (url.searchParams.get("shallow") === "true") return c.json(Object.fromEntries(Object.keys(data).map((key) => [key, true])));
      return c.json(data);
    }
    const node = /^\/([a-z_]+)\.json$/.exec(url.pathname);
    if (node) return c.json(data[node[1] as string] ?? null);
    return c.json(null);
  }

  function firestore(c: Context) {
    const match = /^\/v1\/projects\/([a-z0-9-]+)\/databases\/\(default\)\/documents\/([a-z_]+)$/.exec(new URL(c.req.url).pathname);
    const app = match ? apps.get(match[1] as string) : undefined;
    if (!match || !app || app.template.backend !== "firebase") return c.json({ error: { code: 404, status: "NOT_FOUND" } }, 404);
    const collection = match[2] as string;
    const open = app.plants.some((plant) => plant.kind === "firestore_open" && plant.collection === collection);
    if (!open) return c.json({ error: { code: 403, message: "Missing or insufficient permissions.", status: "PERMISSION_DENIED" } }, 403);
    const rows = firebaseData(app)[collection] ?? [];
    return c.json({
      documents: rows.map((row) => ({
        name: `projects/${app.appId}/databases/(default)/documents/${collection}/${row.id}`,
        fields: Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "number" ? { integerValue: String(v) } : { stringValue: v }]))
      }))
    });
  }

  return {
    app: hono,
    async close() {
      await Promise.all([...pools.values()].map((p) => p.end()));
    }
  };
}
