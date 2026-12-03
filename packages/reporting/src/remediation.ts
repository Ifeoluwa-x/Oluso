import type { Check } from "@oluso/catalogue";
import type { FindingInput, Remediation } from "./types.ts";

const ident = (name: string) => (/^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`);
const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;

export function ownerColumn(fields: string[]): string {
  return fields.find((field) => /^(user_id|owner_id|profile_id|created_by|customer_id|author_id)$/.test(field)) ?? "user_id";
}

function ownerPolicySql(table: string, owner: string): string {
  const t = `public.${ident(table)}`;
  return [
    `alter table ${t} enable row level security;`,
    "",
    `create policy "Users read their own rows" on ${t}`,
    `  for select to authenticated using ((select auth.uid()) = ${ident(owner)});`,
    "",
    `create policy "Users add their own rows" on ${t}`,
    `  for insert to authenticated with check ((select auth.uid()) = ${ident(owner)});`
  ].join("\n");
}

export function remediationFor(check: Check, finding: FindingInput, fields: string[] = []): Remediation {
  const steps = [...check.remediation];
  const owner = ownerColumn(fields);
  switch (check.id) {
    case "C09":
    case "C10":
      return { steps, snippet: { language: "sql", code: ownerPolicySql(finding.resource, owner) } };
    case "C14":
      return {
        steps,
        snippet: {
          language: "sql",
          code: [
            `select policyname, cmd, qual from pg_policies where tablename = ${literal(finding.resource)};`,
            "",
            "-- drop any policy above that only checks that the user is logged in, then:",
            ownerPolicySql(finding.resource, owner)
          ].join("\n")
        }
      };
    case "C11":
      return {
        steps,
        snippet: {
          language: "sql",
          code: [
            `create policy "Owners list their own files" on storage.objects`,
            `  for select to authenticated`,
            `  using (bucket_id = ${literal(finding.resource)} and (select auth.uid())::text = (storage.foldername(name))[1]);`
          ].join("\n")
        }
      };
    case "C12":
      if (finding.resource === "rtdb") {
        return { steps, snippet: { language: "json", code: `{\n  "rules": {\n    ".read": false,\n    ".write": false,\n    "users": {\n      "$uid": {\n        ".read": "auth != null && auth.uid === $uid",\n        ".write": "auth != null && auth.uid === $uid"\n      }\n    }\n  }\n}` } };
      }
      return {
        steps,
        snippet: {
          language: "rules",
          code: `match /${finding.resource.replace(/^firestore:/, "")}/{docId} {\n  allow read, write: if request.auth != null && request.auth.uid == resource.data.user_id;\n}`
        }
      };
    case "C06":
      return {
        steps,
        snippet: {
          language: "text",
          code: [
            "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'",
            "Strict-Transport-Security: max-age=31536000; includeSubDomains",
            "X-Content-Type-Options: nosniff",
            "Referrer-Policy: strict-origin-when-cross-origin"
          ].join("\n")
        }
      };
    case "C07":
      return { steps, snippet: { language: "text", code: `Set-Cookie: ${finding.resource}=...; Path=/; Secure; HttpOnly; SameSite=Lax` } };
    default:
      return { steps };
  }
}
