import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { users } from "@oluso/db";
import type { AppEnv, Deps } from "../context.ts";
import { audit } from "../lib/audit.ts";
import { clientIp, HttpError, readJson } from "../lib/http.ts";
import { dummyHash, hashPassword, verifyPassword } from "../lib/password.ts";
import { createSession, deleteSession, sessionCookie, sessionDays } from "../lib/session.ts";
import { requireUser } from "../middleware.ts";

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Enter your password.").max(200)
});

const registration = credentials.extend({
  password: z.string().min(10, "Use a password of at least 10 characters.").max(200)
});

export function authRoutes(deps: Deps) {
  const app = new Hono<AppEnv>();
  const secure = deps.config.NODE_ENV === "production";

  const startSession = async (c: Context<AppEnv>, userId: string) => {
    const session = await createSession(deps.db, userId);
    setCookie(c, sessionCookie, session.token, { httpOnly: true, secure, sameSite: "Lax", path: "/", maxAge: sessionDays * 86_400 });
  };

  app.post("/register", async (c) => {
    if (!deps.limiters.register.take(clientIp(c)).ok) throw new HttpError(429, "rate_limited", "Too many sign-ups from this address. Try again later.");
    const body = await readJson(c, registration);
    const existing = await deps.db.select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
    if (existing.length) throw new HttpError(409, "email_taken", "An account with this email already exists.");
    const [user] = await deps.db.insert(users).values({ email: body.email, passwordHash: await hashPassword(body.password) }).returning({ id: users.id, email: users.email });
    if (!user) throw new HttpError(500, "server_error", "Could not create the account.");
    await startSession(c, user.id);
    await audit(deps.db, user.id, "user.registered", body.email);
    return c.json({ user }, 201);
  });

  app.post("/login", async (c) => {
    const body = await readJson(c, credentials);
    const limit = deps.limiters.login.take(`${clientIp(c)}|${body.email}`);
    if (!limit.ok) throw new HttpError(429, "rate_limited", `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`);
    const [user] = await deps.db.select().from(users).where(eq(users.email, body.email)).limit(1);
    const valid = await verifyPassword(body.password, user?.passwordHash ?? dummyHash);
    if (!user || !valid) throw new HttpError(401, "invalid_credentials", "The email or password is not correct.");
    await startSession(c, user.id);
    await audit(deps.db, user.id, "user.signed_in", user.email, { ip: clientIp(c) });
    return c.json({ user: { id: user.id, email: user.email } });
  });

  app.post("/logout", async (c) => {
    const token = getCookie(c, sessionCookie);
    if (token) await deleteSession(deps.db, token);
    deleteCookie(c, sessionCookie, { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/me", requireUser(deps), (c) => c.json({ user: c.get("user") }));

  return app;
}
