import { createHash } from "node:crypto";

export function fingerprint(domain: string, checkId: string, resource: string): string {
  const canonical = `${domain.toLowerCase()}|${checkId.toUpperCase()}|${resource.trim().toLowerCase()}`;
  return createHash("sha256").update(canonical).digest("hex").slice(0, 20);
}
