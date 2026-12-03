import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv, Deps } from "./context.ts";
import { HttpError } from "./lib/http.ts";
import { sameOrigin } from "./middleware.ts";
import { auditRoutes } from "./routes/audit-routes.ts";
import { authRoutes } from "./routes/auth-routes.ts";
import { domainRoutes } from "./routes/domain-routes.ts";
import { scanRoutes } from "./routes/scan-routes.ts";

export function createApp(deps: Deps) {
  const app = new Hono<AppEnv>();
  app.use("*", secureHeaders());
  app.use("/api/*", bodyLimit({ maxSize: 64 * 1024 }));
  app.use("/api/*", sameOrigin(deps));

  app.get("/api/health", (c) => c.json({ ok: true }));
  app.route("/api/auth", authRoutes(deps));
  app.route("/api/domains", domainRoutes(deps));
  app.route("/api/scans", scanRoutes(deps));
  app.route("/api/audit", auditRoutes(deps));

  app.notFound((c) => c.json({ error: { code: "not_found", message: "Not found." } }, 404));
  app.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: { code: error.code, message: error.message } }, error.status as 400);
    console.error(error);
    return c.json({ error: { code: "server_error", message: "Something went wrong on our side." } }, 500);
  });
  return app;
}
