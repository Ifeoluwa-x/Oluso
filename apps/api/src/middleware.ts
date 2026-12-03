import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import type { AppEnv, Deps } from "./context.ts";
import { HttpError } from "./lib/http.ts";
import { findSessionUser, sessionCookie } from "./lib/session.ts";

export function requireUser(deps: Deps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = getCookie(c, sessionCookie);
    const user = token ? await findSessionUser(deps.db, token) : null;
    if (!user || !token) throw new HttpError(401, "unauthenticated", "Sign in to continue.");
    c.set("user", user);
    c.set("sessionToken", token);
    await next();
  };
}

export function sameOrigin(deps: Deps): MiddlewareHandler<AppEnv> {
  const allowed = new URL(deps.config.APP_ORIGIN).origin;
  return async (c, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      const origin = c.req.header("origin");
      if (origin && origin !== allowed) throw new HttpError(403, "bad_origin", "Requests must come from the Oluso app.");
      const type = c.req.header("content-type") ?? "";
      const hasBody = Number(c.req.header("content-length") ?? 0) > 0 || c.req.header("transfer-encoding");
      if (hasBody && !type.includes("application/json")) throw new HttpError(415, "unsupported_type", "Send JSON.");
    }
    await next();
  };
}
