import pg from "pg";
import type { AppSpec } from "./variants.ts";
import type { ColumnKind } from "./templates.ts";
import { fakeRows } from "./fake-data.ts";
import { hashPassword, usersFor } from "./users.ts";

export const dbNameFor = (appId: string) => `tb_${appId.replace(/-/g, "_")}`;

const sqlType: Record<ColumnKind, string> = {
  id: "integer primary key",
  owner: "uuid",
  name: "text",
  phone: "text",
  email: "text",
  text: "text",
  money: "integer",
  date: "date",
  address: "text",
  ref: "integer"
};

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Bad identifier ${name}`);
  return `"${name}"`;
};

const literal = (value: string | number) => (typeof value === "number" ? String(value) : `'${value.replace(/'/g, "''")}'`);

export function withDatabase(adminUrl: string, database: string): string {
  const url = new URL(adminUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

export async function ensureRoles(adminUrl: string): Promise<void> {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  try {
    for (const [role, extra] of [
      ["anon", ""],
      ["authenticated", ""],
      ["service_role", " BYPASSRLS"]
    ] as const) {
      const exists = await client.query("select 1 from pg_roles where rolname = $1", [role]);
      if (exists.rowCount === 0) await client.query(`create role ${role} nologin${extra}`);
    }
  } finally {
    await client.end();
  }
}

export function schemaSql(app: AppSpec): string {
  const users = usersFor(app.appId);
  const lines: string[] = [
    "create schema auth;",
    "create table auth.users (id uuid primary key, email text unique not null, password_hash text not null);",
    "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;",
    "grant usage on schema auth to anon, authenticated, service_role;",
    "grant execute on function auth.uid() to anon, authenticated, service_role;",
    "grant usage on schema public to anon, authenticated, service_role;"
  ];
  for (const user of users) {
    lines.push(
      `insert into auth.users values (${literal(user.id)}, ${literal(user.email)}, ${literal(hashPassword(user.password))});`
    );
  }

  for (const table of app.template.tables) {
    const t = ident(table.name);
    const columns = Object.entries(table.columns).map(([name, kind]) => `${ident(name)} ${sqlType[kind]}`);
    lines.push(`create table public.${t} (${columns.join(", ")});`);
    const rows = fakeRows(table, users.map((user) => user.id), 3, app.appId);
    for (const row of rows) {
      const names = Object.keys(row).map(ident).join(", ");
      const values = Object.values(row).map(literal).join(", ");
      lines.push(`insert into public.${t} (${names}) values (${values});`);
    }
    lines.push(`grant all on public.${t} to anon, authenticated, service_role;`);
    lines.push(`alter table public.${t} enable row level security;`);

    const plant = app.plants.find((item) => "table" in item && item.table === table.name);
    if (!table.owned) {
      lines.push(`create policy public_read on public.${t} for select using (true);`);
      continue;
    }
    if (plant?.kind === "rls_off") lines.push(`alter table public.${t} disable row level security;`);
    if (plant?.kind === "select_true") lines.push(`create policy read_all on public.${t} for select using (true);`);
    else if (plant?.kind === "auth_only") lines.push(`create policy signed_in_read on public.${t} for select to authenticated using (true);`);
    else lines.push(`create policy owner_read on public.${t} for select to authenticated using (auth.uid() = user_id);`);
    lines.push(`create policy owner_insert on public.${t} for insert to authenticated with check (auth.uid() = user_id);`);
    lines.push(`create policy owner_update on public.${t} for update to authenticated using (auth.uid() = user_id);`);
    lines.push(`create policy owner_delete on public.${t} for delete to authenticated using (auth.uid() = user_id);`);
  }
  return lines.join("\n");
}

export async function provisionDatabase(adminUrl: string, app: AppSpec): Promise<void> {
  const name = dbNameFor(app.appId);
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.query(`create database ${name}`);
  } finally {
    await admin.end();
  }
  const client = new pg.Client({ connectionString: withDatabase(adminUrl, name) });
  await client.connect();
  try {
    await client.query(schemaSql(app));
  } finally {
    await client.end();
  }
}

export async function tableChecksums(adminUrl: string, app: AppSpec): Promise<Record<string, string>> {
  const client = new pg.Client({ connectionString: withDatabase(adminUrl, dbNameFor(app.appId)) });
  await client.connect();
  try {
    const sums: Record<string, string> = {};
    for (const table of ["auth.users", ...app.template.tables.map((t) => `public.${ident(t.name)}`)]) {
      const result = await client.query(
        `select count(*)::int as n, coalesce(md5(string_agg(x::text, '|' order by x::text)), '') as sum from ${table} x`
      );
      sums[table] = `${result.rows[0].n}:${result.rows[0].sum}`;
    }
    return sums;
  } finally {
    await client.end();
  }
}
