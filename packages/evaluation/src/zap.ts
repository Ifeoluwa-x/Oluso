import type { Label } from "./score.ts";

export const zapMapping: Record<string, { check: string; resource: (param: string) => string; name: string }> = {
  "10038": { check: "C06", resource: () => "security-headers", name: "Content Security Policy header not set" },
  "10020": { check: "C06", resource: () => "security-headers", name: "Missing anti-clickjacking header" },
  "10035": { check: "C06", resource: () => "security-headers", name: "Strict-Transport-Security header not set" },
  "10021": { check: "C06", resource: () => "security-headers", name: "X-Content-Type-Options header missing" },
  "10010": { check: "C07", resource: (param) => param, name: "Cookie no HttpOnly flag" },
  "10011": { check: "C07", resource: (param) => param, name: "Cookie without Secure flag" },
  "10054": { check: "C07", resource: (param) => param, name: "Cookie without SameSite attribute" },
  "90022": { check: "C08", resource: () => "error-pages", name: "Application error disclosure" },
  "10023": { check: "C08", resource: () => "error-pages", name: "Information disclosure: debug error messages" },
  "10098": { check: "C15", resource: () => "cors", name: "Cross-domain misconfiguration" },
  "40034": { check: "C04", resource: () => "/.env", name: ".env information leak" },
  "40035": { check: "C05", resource: () => "/.git", name: "Hidden file found" }
};

type ZapReport = { site?: { "@name"?: string; alerts?: { pluginid?: string; instances?: { param?: string; uri?: string }[] }[] }[] };

export function parseZapReport(appId: string, report: ZapReport): { labels: Label[]; unmapped: string[] } {
  const labels = new Map<string, Label>();
  const unmapped = new Set<string>();
  for (const site of report.site ?? []) {
    for (const alert of site.alerts ?? []) {
      const mapping = alert.pluginid ? zapMapping[alert.pluginid] : undefined;
      if (!mapping) {
        if (alert.pluginid) unmapped.add(alert.pluginid);
        continue;
      }
      const instances = alert.instances?.length ? alert.instances : [{ param: "" }];
      for (const instance of instances) {
        const resource = mapping.resource(instance.param ?? "");
        if (!resource) continue;
        const label = { app: appId, check: mapping.check, resource };
        labels.set(`${label.check}|${label.resource}`, label);
      }
    }
  }
  return { labels: [...labels.values()], unmapped: [...unmapped] };
}
