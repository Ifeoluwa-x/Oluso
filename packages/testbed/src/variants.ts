import { splits, templates, type TemplateSpec } from "./templates.ts";
import { seededRandom } from "./fake-data.ts";

export type Plant =
  | { kind: "rls_off"; table: string }
  | { kind: "select_true"; table: string }
  | { kind: "auth_only"; table: string }
  | { kind: "service_key" }
  | { kind: "secret"; provider: "stripe" | "openai" | "paystack" }
  | { kind: "source_maps" }
  | { kind: "env" }
  | { kind: "git" }
  | { kind: "headers" }
  | { kind: "cookie" }
  | { kind: "errors" }
  | { kind: "bucket" }
  | { kind: "api_unauth" }
  | { kind: "cors" }
  | { kind: "rtdb_open" }
  | { kind: "firestore_open"; collection: string };

export type Split = "dev" | "val" | "test";

export type AppSpec = {
  appId: string;
  template: TemplateSpec;
  variant: number;
  split: Split;
  keyStyle: "legacy" | "new";
  plants: Plant[];
};

export type AnswerEntry = { app: string; check: string; resource: string };

export const sessionCookieName = "app_session";

function plantPool(template: TemplateSpec): Plant[] {
  const owned = template.tables.filter((table) => table.owned).map((table) => table.name);
  const [first = "", second = first] = owned;
  const shared: Plant[] = [
    { kind: "secret", provider: "stripe" },
    { kind: "source_maps" },
    { kind: "env" },
    { kind: "git" },
    { kind: "headers" },
    { kind: "cookie" },
    { kind: "errors" },
    { kind: "api_unauth" },
    { kind: "cors" },
    { kind: "secret", provider: "openai" }
  ];
  if (template.backend === "firebase") {
    return [
      { kind: "rtdb_open" },
      { kind: "firestore_open", collection: first },
      { kind: "firestore_open", collection: second },
      ...shared,
      { kind: "secret", provider: "paystack" }
    ];
  }
  return [
    { kind: "rls_off", table: first },
    { kind: "auth_only", table: second },
    { kind: "select_true", table: second },
    { kind: "auth_only", table: first },
    { kind: "service_key" },
    { kind: "bucket" },
    ...shared,
    { kind: "secret", provider: "paystack" },
    { kind: "rls_off", table: second }
  ];
}

function tableOf(plant: Plant): string | undefined {
  return "table" in plant ? plant.table : undefined;
}

export function buildApps(): AppSpec[] {
  const apps: AppSpec[] = [];
  templates.forEach((template, templateIndex) => {
    const split = (Object.keys(splits) as Split[]).find((name) => splits[name].includes(template.id));
    if (!split) throw new Error(`Template ${template.id} has no split`);
    const pool = plantPool(template);
    const rand = seededRandom(`plants:${template.id}`);
    const order = pool.map((plant, index) => ({ plant, sort: rand() + index * 0 })).sort((a, b) => a.sort - b.sort);
    const buckets: Plant[][] = [[], [], [], []];
    order.forEach(({ plant }, index) => {
      let slot = (index + templateIndex) % 4;
      for (let tries = 0; tries < 4; tries += 1) {
        const table = tableOf(plant);
        const clash = table !== undefined && (buckets[slot] ?? []).some((other) => tableOf(other) === table);
        if (!clash) break;
        slot = (slot + 1) % 4;
      }
      (buckets[slot] as Plant[]).push(plant);
    });
    for (let variant = 0; variant < 5; variant += 1) {
      apps.push({
        appId: `${template.id}-v${variant}`,
        template,
        variant,
        split,
        keyStyle: variant % 2 === 0 ? "legacy" : "new",
        plants: variant === 0 ? [] : (buckets[variant - 1] as Plant[])
      });
    }
  });
  return apps;
}

export function answersFor(app: AppSpec): AnswerEntry[] {
  const entries: AnswerEntry[] = [];
  const add = (check: string, resource: string) => entries.push({ app: app.appId, check, resource });
  for (const plant of app.plants) {
    switch (plant.kind) {
      case "rls_off":
        add("C09", plant.table);
        add("C10", plant.table);
        break;
      case "select_true":
        add("C09", plant.table);
        break;
      case "auth_only":
        add("C14", plant.table);
        break;
      case "service_key":
        add("C01", "supabase-secret-key");
        break;
      case "secret":
        add("C02", `${plant.provider}-secret-key`);
        break;
      case "source_maps":
        add("C03", "source-maps");
        break;
      case "env":
        add("C04", "/.env");
        break;
      case "git":
        add("C05", "/.git");
        break;
      case "headers":
        add("C06", "security-headers");
        break;
      case "cookie":
        add("C07", sessionCookieName);
        break;
      case "errors":
        add("C08", "error-pages");
        break;
      case "bucket":
        add("C11", app.template.bucket);
        break;
      case "api_unauth":
        add("C13", app.template.privateApi);
        break;
      case "cors":
        add("C15", "cors");
        break;
      case "rtdb_open":
        add("C12", "rtdb");
        break;
      case "firestore_open":
        add("C12", `firestore:${plant.collection}`);
        break;
    }
  }
  return entries;
}

export const has = (app: AppSpec, kind: Plant["kind"]) => app.plants.some((plant) => plant.kind === kind);
