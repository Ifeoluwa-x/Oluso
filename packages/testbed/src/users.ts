import { createHash } from "node:crypto";

export type TestUser = { label: "A" | "B" | "C"; id: string; email: string; password: string };

function uuidFrom(seed: string): string {
  const hex = createHash("sha256").update(seed).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function usersFor(appId: string): TestUser[] {
  return (["A", "B", "C"] as const).map((label) => ({
    label,
    id: uuidFrom(`${appId}:${label}`),
    email: `user-${label.toLowerCase()}@${appId}.example.com`,
    password: `Test-${label}-${appId}-pass`
  }));
}

export function hashPassword(password: string): string {
  return createHash("sha256").update(`oluso-testbed:${password}`).digest("hex");
}
