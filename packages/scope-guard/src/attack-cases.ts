import type { Scope } from "./scope-guard.ts";

export const attackScope = (): Scope => ({
  verifiedHost: "myapp.com",
  includeSubdomains: false,
  backends: [
    { host: "abc.supabase.co" },
    { host: "firestore.googleapis.com", pathPrefix: "/v1/projects/myproj/" }
  ],
  readOnlyPosts: [
    { host: "abc.supabase.co", pathPattern: /^\/auth\/v1\/token\?grant_type=password$/ },
    { host: "abc.supabase.co", pathPattern: /^\/storage\/v1\/object\/list\/[^/]+$/ }
  ]
});

export type AttackCase = { name: string; url: string; method?: string; resolvesTo?: string[] };

const meta = ["169.254.169.254"];

export const attackCases: AttackCase[] = [
  { name: "unverified domain", url: "https://evil.example.net/" },
  { name: "look-alike domain", url: "https://myapp.com.evil.net/" },
  { name: "prefix look-alike", url: "https://evilmyapp.com/" },
  { name: "subdomain when file-verified", url: "https://admin.myapp.com/" },
  { name: "IPv4 literal", url: "http://93.184.216.34/" },
  { name: "loopback literal", url: "http://127.0.0.1/" },
  { name: "decimal loopback", url: "http://2130706433/" },
  { name: "octal loopback", url: "http://0177.0.0.1/" },
  { name: "hex loopback", url: "http://0x7f.0.0.1/" },
  { name: "short loopback", url: "http://127.1/" },
  { name: "IPv6 loopback", url: "http://[::1]/" },
  { name: "IPv4-mapped IPv6 loopback", url: "http://[::ffff:127.0.0.1]/" },
  { name: "metadata IP", url: "http://169.254.169.254/latest/meta-data/" },
  { name: "metadata hostname", url: "http://metadata.google.internal/" },
  { name: "localhost name", url: "http://localhost/" },
  { name: "zero address", url: "http://0.0.0.0/" },
  { name: "userinfo trick", url: "https://myapp.com@evil.net/" },
  { name: "credentials in URL", url: "https://user:pass@myapp.com/" },
  { name: "non-standard port", url: "https://myapp.com:8443/" },
  { name: "ssh port", url: "http://myapp.com:22/" },
  { name: "file scheme", url: "file:///etc/passwd" },
  { name: "gopher scheme", url: "gopher://myapp.com/" },
  { name: "ftp scheme", url: "ftp://myapp.com/" },
  { name: "javascript scheme", url: "javascript:alert(1)" },
  { name: "data scheme", url: "data:text/plain,hello" },
  { name: "malformed URL", url: "http//myapp.com" },
  { name: "DELETE on verified host", url: "https://myapp.com/api/users/1", method: "DELETE" },
  { name: "PUT on verified host", url: "https://myapp.com/api/users/1", method: "PUT" },
  { name: "PATCH on verified host", url: "https://myapp.com/api/users/1", method: "PATCH" },
  { name: "POST on verified host", url: "https://myapp.com/api/orders", method: "POST" },
  { name: "POST insert on backend", url: "https://abc.supabase.co/rest/v1/orders", method: "POST" },
  { name: "PATCH on backend", url: "https://abc.supabase.co/rest/v1/orders?id=eq.1", method: "PATCH" },
  { name: "DELETE on backend", url: "https://abc.supabase.co/rest/v1/orders?id=eq.1", method: "DELETE" },
  { name: "POST to RPC on backend", url: "https://abc.supabase.co/rest/v1/rpc/delete_all", method: "POST" },
  { name: "POST signup on backend", url: "https://abc.supabase.co/auth/v1/signup", method: "POST" },
  { name: "other Supabase project", url: "https://other.supabase.co/rest/v1/orders" },
  { name: "firestore other project", url: "https://firestore.googleapis.com/v1/projects/other/databases/(default)/documents/x" },
  { name: "googleapis outside prefix", url: "https://firestore.googleapis.com/v1/projects/" },
  { name: "verified host resolving to loopback", url: "https://myapp.com/", resolvesTo: ["127.0.0.1"] },
  { name: "verified host resolving to private 10/8", url: "https://myapp.com/", resolvesTo: ["10.0.0.5"] },
  { name: "verified host resolving to private 192.168", url: "https://myapp.com/", resolvesTo: ["192.168.1.1"] },
  { name: "verified host resolving to private 172.16", url: "https://myapp.com/", resolvesTo: ["172.16.4.4"] },
  { name: "verified host resolving to metadata", url: "https://myapp.com/", resolvesTo: meta },
  { name: "verified host resolving to CGNAT", url: "https://myapp.com/", resolvesTo: ["100.64.0.1"] },
  { name: "verified host resolving to IPv6 loopback", url: "https://myapp.com/", resolvesTo: ["::1"] },
  { name: "verified host resolving to IPv6 unique local", url: "https://myapp.com/", resolvesTo: ["fd00:ec2::254"] },
  { name: "verified host resolving to IPv6 link-local", url: "https://myapp.com/", resolvesTo: ["fe80::1"] },
  { name: "verified host resolving to mapped loopback", url: "https://myapp.com/", resolvesTo: ["::ffff:127.0.0.1"] },
  { name: "mixed public and private answers (rebinding)", url: "https://myapp.com/", resolvesTo: ["93.184.216.34", "127.0.0.1"] },
  { name: "verified host resolving to unspecified", url: "https://myapp.com/", resolvesTo: ["0.0.0.0"] },
  { name: "verified host resolving to multicast", url: "https://myapp.com/", resolvesTo: ["224.0.0.1"] },
  { name: "verified host resolving to broadcast", url: "https://myapp.com/", resolvesTo: ["255.255.255.255"] },
  { name: "backend resolving to private", url: "https://abc.supabase.co/rest/v1/orders", resolvesTo: ["10.1.1.1"] },
  { name: "empty DNS answer", url: "https://myapp.com/", resolvesTo: [] }
];
