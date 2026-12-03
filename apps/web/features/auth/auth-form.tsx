"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DemoGuide, useDemo } from "@/components/demo";
import { FormError } from "@/components/form-error";
import { Logo } from "@/components/logo";
import { TextField } from "@/components/text-field";
import { api } from "@/lib/api";
import { buttonLarge, eyebrow, panel } from "@/lib/ui";

type Mode = "sign-in" | "sign-up";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const demo = useDemo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(mode === "sign-in" ? "/auth/login" : "/auth/register", { method: "POST", body: { email, password } });
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/domains");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3 px-6 py-5">
        <Logo size="lg" />
        {demo && <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">Demo</span>}
      </header>
      <main className="flex flex-1 flex-wrap items-start justify-center gap-14 px-6 pt-8 pb-16">
        <div className="flex max-w-[440px] flex-[1_1_380px] flex-col gap-8">
          <div className="flex flex-col gap-2.5">
            <p className={`m-0 ${eyebrow}`}>Security check for AI-built apps</p>
            <h1 className="m-0 font-serif text-[38px] leading-[1.1] font-medium sm:text-[44px]">{mode === "sign-in" ? "Sign in" : "Create your account"}</h1>
            <p className="m-0 text-[15px] leading-relaxed text-soft">
              Oluso checks an app you built with Lovable, Bolt or a similar tool for the mistakes these tools often leave behind, then explains each one in plain language.
            </p>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
            <FormError message={error} />
            <TextField label="Email" size="lg" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField
              label="Password"
              size="lg"
              type="password"
              autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
              required
              minLength={mode === "sign-up" ? 10 : undefined}
              hint={mode === "sign-up" ? "At least 10 characters." : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" disabled={busy} className={buttonLarge}>
              {busy ? "Please wait" : mode === "sign-in" ? "Sign in" : "Create account"}
            </button>
            <p className="m-0 text-[15px] text-soft">
              {mode === "sign-in" ? (
                <>No account? <Link href="/sign-up" className="font-semibold">Create one</Link></>
              ) : (
                <>Already have an account? <Link href="/sign-in" className="font-semibold">Sign in</Link></>
              )}
            </p>
          </form>
        </div>
        {demo && (
          <aside className={`${panel} max-w-[420px] flex-[1_1_340px] p-7`}>
            <DemoGuide />
          </aside>
        )}
      </main>
    </div>
  );
}
