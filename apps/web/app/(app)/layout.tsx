import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { serverApi } from "@/lib/server-api";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { status, data } = await serverApi<{ user: { id: string; email: string } }>("/auth/me");
  if (status === 401 || !data) redirect("/sign-in");
  return (
    <div className="min-h-dvh">
      <AppHeader email={data.user.email} />
      <main className="mx-auto flex max-w-[1180px] flex-col gap-6 px-4 pt-8 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
