import { createHash } from "node:crypto";
import { serve, type ServerType } from "@hono/node-server";
import { answersFor, buildApps, type AnswerEntry, type AppSpec, type Split } from "./variants.ts";
import { ensureRoles, provisionDatabase, tableChecksums } from "./database.ts";
import { createGateway, endpointsFor, firestoreHost, rtdbHost, siteHost, supabaseHost } from "./gateway.ts";
import { usersFor } from "./users.ts";

export type TestbedOptions = { adminUrl: string; port: number; splits?: Split[]; provision?: boolean };

export type TestbedApp = {
  appId: string;
  split: Split;
  backend: "supabase" | "firebase";
  url: string;
  domain: string;
  accounts: { email: string; password: string }[];
};

export type RunningTestbed = {
  port: number;
  apps: TestbedApp[];
  specs: AppSpec[];
  answerKey: AnswerEntry[];
  hosts: Map<string, string>;
  checksums(appId: string): Promise<Record<string, string>>;
  close(): Promise<void>;
};

export function selectApps(splits?: Split[]): AppSpec[] {
  const all = buildApps();
  return splits ? all.filter((app) => splits.includes(app.split)) : all;
}

export function answerKey(apps: AppSpec[]): AnswerEntry[] {
  return apps.flatMap(answersFor);
}

export function answerKeyHash(entries: AnswerEntry[]): string {
  const canonical = entries.map((e) => `${e.app}|${e.check}|${e.resource}`).sort().join("\n");
  return createHash("sha256").update(canonical).digest("hex");
}

export function testbedHosts(apps: AppSpec[]): Map<string, string> {
  const hosts = new Map<string, string>([[firestoreHost, "127.0.0.1"]]);
  for (const app of apps) {
    hosts.set(siteHost(app.appId), "127.0.0.1");
    hosts.set(supabaseHost(app.appId), "127.0.0.1");
    hosts.set(rtdbHost(app.appId), "127.0.0.1");
  }
  return hosts;
}

export async function provisionAll(adminUrl: string, apps: AppSpec[]): Promise<void> {
  await ensureRoles(adminUrl);
  const supabaseApps = apps.filter((app) => app.template.backend === "supabase");
  for (let i = 0; i < supabaseApps.length; i += 6) {
    await Promise.all(supabaseApps.slice(i, i + 6).map((app) => provisionDatabase(adminUrl, app)));
  }
}

export async function startTestbed(options: TestbedOptions): Promise<RunningTestbed> {
  const specs = selectApps(options.splits);
  if (options.provision !== false) await provisionAll(options.adminUrl, specs);
  const gateway = createGateway({ adminUrl: options.adminUrl, port: options.port, apps: specs });
  const server: ServerType = await new Promise((resolve) => {
    const s = serve({ fetch: gateway.app.fetch, port: options.port, hostname: "127.0.0.1" }, () => resolve(s));
  });

  return {
    port: options.port,
    specs,
    answerKey: answerKey(specs),
    hosts: testbedHosts(specs),
    apps: specs.map((app) => ({
      appId: app.appId,
      split: app.split,
      backend: app.template.backend,
      url: endpointsFor(app.appId, options.port).site,
      domain: siteHost(app.appId),
      accounts: usersFor(app.appId)
        .filter((user) => user.label !== "C")
        .map((user) => ({ email: user.email, password: user.password }))
    })),
    checksums: async (appId: string) => {
      const app = specs.find((spec) => spec.appId === appId);
      if (!app || app.template.backend !== "supabase") return {};
      return tableChecksums(options.adminUrl, app);
    },
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await gateway.close();
    }
  };
}
