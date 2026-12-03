export type ScopeReason =
  | "bad-url"
  | "scheme"
  | "credentials"
  | "port"
  | "host-out-of-scope"
  | "path-out-of-scope"
  | "internal-address"
  | "dns-failure"
  | "method"
  | "too-many-redirects";

export class ScopeError extends Error {
  readonly reason: ScopeReason;
  readonly target: string;

  constructor(reason: ScopeReason, target: string, detail?: string) {
    super(`Blocked (${reason}): ${target}${detail ? ` - ${detail}` : ""}`);
    this.name = "ScopeError";
    this.reason = reason;
    this.target = target;
  }
}
