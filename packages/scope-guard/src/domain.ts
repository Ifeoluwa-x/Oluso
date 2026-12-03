import { isIpLiteral } from "./ip-policy.ts";

const blockedSuffixes = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet"];

export class DomainError extends Error {}

export function normaliseDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) throw new DomainError("Enter a domain name.");

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new DomainError("That is not a valid domain name.");
  }

  if (url.username || url.password) throw new DomainError("A domain cannot contain a user name or password.");
  const host = url.hostname.replace(/\.$/, "");

  if (isIpLiteral(host)) throw new DomainError("Use a domain name, not an IP address.");
  if (host === "localhost" || blockedSuffixes.some((suffix) => host.endsWith(suffix))) {
    throw new DomainError("Internal host names cannot be scanned.");
  }
  if (!host.includes(".")) throw new DomainError("Use a full domain name, such as myapp.com.");
  if (host.length > 253) throw new DomainError("That domain name is too long.");

  for (const label of host.split(".")) {
    if (!/^(?!-)[a-z0-9-]{1,63}(?<!-)$/.test(label)) throw new DomainError("That domain name has an invalid part.");
  }
  return host;
}

export function hostMatches(host: string, pattern: string, includeSubdomains: boolean): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  const p = pattern.toLowerCase().replace(/\.$/, "");
  return h === p || (includeSubdomains && h.endsWith(`.${p}`));
}
