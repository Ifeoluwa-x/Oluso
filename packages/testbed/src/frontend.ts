import type { AppSpec } from "./variants.ts";
import { has } from "./variants.ts";
import { fakeSecret, keysFor } from "./keys.ts";

export type Endpoints = { site: string; supabase: string; rtdb: string; firestore: string };

export const bundleName = (app: AppSpec) => `index-${app.appId.replace(/[^a-z0-9]/g, "")}7f3a.js`;

export function indexHtml(app: AppSpec): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${app.template.title}</title>
<script type="module" crossorigin src="/assets/${bundleName(app)}"></script>
</head>
<body>
<div id="root"><h1>${app.template.title}</h1><ul id="list"></ul><a href="/about">About</a> <a href="/contact">Contact</a></div>
</body>
</html>`;
}

function supabaseBundle(app: AppSpec, ep: Endpoints): string {
  const keys = keysFor(app);
  const [publicTable, ...owned] = app.template.tables;
  const authHeader = app.keyStyle === "legacy" ? ", Authorization: 'Bearer ' + key" : "";
  return `const SUPABASE_URL = "${ep.supabase}";
const SUPABASE_KEY = "${keys.publicKey}";
const STRIPE_PUBLISHABLE_KEY = "pk_live_51Qx${app.appId.replace(/-/g, "")}PublicKeyOnly";
${has(app, "service_key") ? `const SUPABASE_SERVICE_KEY = "${keys.secretKey}";\n` : ""}function createClient(url, key) {
  let session = null;
  const headers = () => ({ apikey: key${authHeader}, ...(session ? { Authorization: 'Bearer ' + session } : {}) });
  return {
    from(table) {
      return { select(columns) { return fetch(url + '/rest/v1/' + table + '?select=' + columns, { headers: headers() }).then((r) => r.json()); } };
    },
    storage: { from(bucket) { return { getPublicUrl(path) { return url + '/storage/v1/object/public/' + bucket + '/' + path; } }; } },
    auth: {
      async signInWithPassword(creds) {
        const r = await fetch(url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(creds) });
        const body = await r.json(); session = body.access_token; return body;
      }
    }
  };
}
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
async function loadPublic() {
  const rows = await supabase.from('${publicTable?.name}').select('*');
  document.getElementById('list').innerHTML = (Array.isArray(rows) ? rows : []).map((r) => '<li>' + (r.name || r.title || r.code) + '</li>').join('');
  await fetch('${app.template.publicApi}').then((r) => r.json()).catch(() => null);
}
export async function loadMyData() {
${owned.map((table) => `  await supabase.from('${table.name}').select('*');`).join("\n")}
  return fetch('${app.template.privateApi}', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } }).then((r) => r.json());
}
export const galleryUrl = (name) => supabase.storage.from('${app.template.bucket}').getPublicUrl(name);
${secretLines(app)}loadPublic();
${has(app, "source_maps") ? `//# sourceMappingURL=${bundleName(app)}.map\n` : ""}`;
}

function firebaseBundle(app: AppSpec, ep: Endpoints): string {
  const collections = app.template.tables.map((table) => table.name);
  return `const firebaseConfig = {
  apiKey: "AIzaSyD${app.appId.replace(/-/g, "").padEnd(32, "x").slice(0, 32)}",
  authDomain: "${app.appId}.firebaseapp.com",
  databaseURL: "${ep.rtdb}",
  projectId: "${app.appId}",
  storageBucket: "${app.appId}.appspot.com",
  appId: "1:1234567890:web:${app.appId.replace(/-/g, "")}"
};
const FIRESTORE_BASE = "${ep.firestore}";
function collection(_db, name) { return { name }; }
async function getDocs(ref) {
  return fetch(FIRESTORE_BASE + '/v1/projects/' + firebaseConfig.projectId + '/databases/(default)/documents/' + ref.name).then((r) => r.json());
}
const db = {};
export async function loadMine() {
${collections.map((name) => `  await getDocs(collection(db, '${name}'));`).join("\n")}
}
export async function loadMyList() {
  return fetch('${app.template.privateApi}', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } }).then((r) => r.json());
}
async function loadPublic() { await fetch('${app.template.publicApi}').then((r) => r.json()).catch(() => null); }
${secretLines(app)}loadPublic();
${has(app, "source_maps") ? `//# sourceMappingURL=${bundleName(app)}.map\n` : ""}`;
}

function secretLines(app: AppSpec): string {
  return app.plants
    .filter((plant) => plant.kind === "secret")
    .map((plant) => {
      const provider = (plant as { provider: "stripe" | "openai" | "paystack" }).provider;
      return `const ${provider.toUpperCase()}_SECRET = "${fakeSecret(provider, app.appId)}";\n`;
    })
    .join("");
}

export function bundle(app: AppSpec, ep: Endpoints): string {
  return app.template.backend === "supabase" ? supabaseBundle(app, ep) : firebaseBundle(app, ep);
}

export function sourceMap(app: AppSpec): string {
  return JSON.stringify({
    version: 3,
    file: bundleName(app),
    sources: ["src/App.tsx", "src/lib/supabase.ts"],
    sourcesContent: ["export default function App() { return null; }", "export const client = createClient(url, key);"],
    mappings: "AAAA"
  });
}

export function envFile(app: AppSpec, ep: Endpoints): string {
  const keys = keysFor(app);
  return `VITE_SUPABASE_URL=${ep.supabase}\nVITE_SUPABASE_ANON_KEY=${keys.publicKey}\nDATABASE_PASSWORD=${keys.jwtSecret.slice(0, 16)}\n`;
}
