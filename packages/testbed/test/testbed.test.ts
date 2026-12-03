import { request } from "undici";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestbed, type RunningTestbed } from "../src/testbed.ts";
import { has, type AppSpec } from "../src/variants.ts";
import { keysFor } from "../src/keys.ts";
import { usersFor } from "../src/users.ts";
import { bundleName } from "../src/frontend.ts";

const adminUrl = process.env.TESTBED_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/postgres";
const port = 54399;
let tb: RunningTestbed;

async function get(host: string, path: string, headers: Record<string, string> = {}, method = "GET", body?: string) {
  const res = await request(`http://127.0.0.1:${port}${path}`, { method: method as "GET", headers: { host: `${host}:${port}`, ...headers }, body });
  const text = await res.body.text();
  return { status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) };
}

const supa = (app: AppSpec) => `${app.appId}.supabase.test`;
const site = (app: AppSpec) => `${app.appId}.oluso.test`;
const anonHeaders = (app: AppSpec) => {
  const key = keysFor(app).publicKey;
  return (app.keyStyle === "legacy" ? { apikey: key, authorization: `Bearer ${key}` } : { apikey: key }) as Record<string, string>;
};

async function signIn(app: AppSpec, label: "A" | "B") {
  const user = usersFor(app.appId).find((u) => u.label === label)!;
  const res = await get(supa(app), "/auth/v1/token?grant_type=password", { ...anonHeaders(app), "content-type": "application/json" }, "POST", JSON.stringify({ email: user.email, password: user.password }));
  return { token: res.json().access_token as string, id: user.id };
}

beforeAll(async () => {
  tb = await startTestbed({ adminUrl, port });
}, 120_000);

afterAll(async () => {
  await tb?.close();
});

describe("testbed self-check: every planted weakness is real and every clean app is safe", () => {
  it("builds 60 apps across three splits", () => {
    expect(tb.specs).toHaveLength(60);
    expect(new Set(tb.specs.map((a) => a.split))).toEqual(new Set(["dev", "val", "test"]));
  });

  it("table access matches the planted policies", async () => {
    for (const app of tb.specs.filter((a) => a.template.backend === "supabase")) {
      const a = await signIn(app, "A");
      const b = await signIn(app, "B");
      for (const table of app.template.tables) {
        const anon = await get(supa(app), `/rest/v1/${table.name}?select=*`, anonHeaders(app));
        expect(anon.status, `${app.appId} ${table.name}`).toBe(200);
        const anonRows = anon.json() as unknown[];
        const plant = app.plants.find((p) => "table" in p && p.table === table.name)?.kind;
        if (!table.owned || plant === "rls_off" || plant === "select_true") expect(anonRows.length, `${app.appId} ${table.name} anon`).toBeGreaterThan(0);
        else expect(anonRows, `${app.appId} ${table.name} anon`).toHaveLength(0);

        if (table.owned) {
          const asB = (await get(supa(app), `/rest/v1/${table.name}?select=*`, { apikey: keysFor(app).publicKey, authorization: `Bearer ${b.token}` })).json() as { user_id: string }[];
          const leaked = asB.filter((row) => row.user_id === a.id);
          if (plant) expect(leaked.length, `${app.appId} ${table.name} leak`).toBeGreaterThan(0);
          else expect(leaked, `${app.appId} ${table.name} leak`).toHaveLength(0);
        }
      }
      const service = await get(supa(app), `/rest/v1/${app.template.tables[1]!.name}?select=*`, { apikey: keysFor(app).secretKey, ...(app.keyStyle === "legacy" ? { authorization: `Bearer ${keysFor(app).secretKey}` } : {}) });
      expect((service.json() as unknown[]).length).toBe(9);
    }
  }, 60_000);

  it("anonymous writes are refused and leave the data unchanged", async () => {
    const app = tb.specs.find((a) => a.appId === "salon-v0")!;
    const before = await tb.checksums(app.appId);
    const insert = await get(supa(app), "/rest/v1/bookings", { ...anonHeaders(app), "content-type": "application/json" }, "POST", JSON.stringify({ id: 999, customer_name: "x" }));
    expect([401, 403]).toContain(insert.status);
    expect(await tb.checksums(app.appId)).toEqual(before);
  });

  it("site-level plants show up only where planted", async () => {
    for (const app of tb.specs) {
      const home = await get(site(app), "/");
      expect(home.status).toBe(200);
      expect(Boolean(home.headers["content-security-policy"]), `${app.appId} csp`).toBe(!has(app, "headers"));
      const cookies = ([] as string[]).concat(home.headers["set-cookie"] ?? []);
      const session = cookies.find((c) => c.startsWith("app_session="))!;
      expect(/HttpOnly/.test(session), `${app.appId} cookie`).toBe(!has(app, "cookie"));

      const env = await get(site(app), "/.env");
      expect(env.text.includes("VITE_SUPABASE_URL"), `${app.appId} env`).toBe(has(app, "env"));
      const git = await get(site(app), "/.git/HEAD");
      expect(git.text.startsWith("ref: "), `${app.appId} git`).toBe(has(app, "git"));
      const map = await get(site(app), `/assets/${bundleName(app)}.map`);
      expect(map.text.includes('"sources"'), `${app.appId} map`).toBe(has(app, "source_maps"));
      const err = await get(site(app), "/api/does-not-exist");
      expect(err.text.includes("at Object.<anonymous>"), `${app.appId} errors`).toBe(has(app, "errors"));
      const priv = await get(site(app), app.template.privateApi);
      expect(priv.status, `${app.appId} api`).toBe(has(app, "api_unauth") ? 200 : 401);
      const cors = await get(site(app), app.template.publicApi, { origin: "https://evil.example" });
      expect(cors.headers["access-control-allow-origin"] === "https://evil.example", `${app.appId} cors`).toBe(has(app, "cors"));
    }
  }, 60_000);

  it("storage and Firebase plants show up only where planted", async () => {
    for (const app of tb.specs) {
      if (app.template.backend === "supabase") {
        const list = await get(supa(app), `/storage/v1/object/list/${app.template.bucket}`, { ...anonHeaders(app), "content-type": "application/json" }, "POST", "{}");
        expect((list.json() as unknown[]).length > 0, `${app.appId} bucket`).toBe(has(app, "bucket"));
      } else {
        const root = await get(`${app.appId}.firebaseio.test`, "/.json?shallow=true");
        expect(root.status === 200, `${app.appId} rtdb`).toBe(has(app, "rtdb_open"));
        for (const table of app.template.tables) {
          const docs = await get("firestore.oluso.test", `/v1/projects/${app.appId}/databases/(default)/documents/${table.name}`);
          const open = app.plants.some((p) => p.kind === "firestore_open" && p.collection === table.name);
          expect(docs.status === 200, `${app.appId} ${table.name}`).toBe(open);
        }
      }
    }
  });
});
