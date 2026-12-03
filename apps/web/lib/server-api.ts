import { cookies } from "next/headers";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

export async function serverApi<T>(path: string): Promise<{ status: number; data: T | null }> {
  const store = await cookies();
  const session = store.get("oluso_session");
  const response = await fetch(`${apiUrl}/api${path}`, {
    headers: session ? { cookie: `oluso_session=${session.value}` } : {},
    cache: "no-store"
  }).catch(() => null);
  if (!response) return { status: 503, data: null };
  const data = response.ok ? ((await response.json()) as T) : null;
  return { status: response.status, data };
}
