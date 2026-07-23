import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { session } from "./routes/session";
import { pautas } from "./routes/pautas";
import { locks } from "./routes/locks";
import { content } from "./routes/content";
import { approvals } from "./routes/approvals";
import { publications } from "./routes/publications";
import { boxes } from "./routes/boxes";
import { audit } from "./routes/audit";
import { dashboards } from "./routes/dashboards";
import { admin } from "./routes/admin";

// API features are oRPC procedures, one file per feature in ./routes/,
// composed into this router — typed end-to-end via the clients
// (web: src/web/lib/api.ts, mobile: lib/api.ts).
// Keep each routes/ file under 500 lines (`bun run lint` enforces this);
// split into more feature files as they grow.
// Patterns and examples: skills/app/references/api.md
export const router = {
  ping,
  session,
  pautas,
  locks,
  content,
  approvals,
  publications,
  boxes,
  audit,
  dashboards,
  admin,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);
// Rare plain-HTTP endpoints (webhooks, streaming, the Better Auth handler)
// register here with full paths, e.g. app.post("/api/webhooks/example", ...)

export default app;
