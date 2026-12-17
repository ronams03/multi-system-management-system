/**
 * Elysia API server entrypoint (Bun).
 *
 *   bun run api        -> watch mode on http://127.0.0.1:3001
 *   bun run api:start  -> production mode
 *
 * Env: PORT (default 3001), HOST (default 127.0.0.1 — set 0.0.0.0 in containers).
 * The Next.js frontend proxies /api/* to this server (see rewrites in
 * next.config.ts, ELYSIA_URL env overrides the target).
 */
import { app } from "./app";

const port = Number(process.env.PORT ?? 3001);
const hostname = process.env.HOST ?? "127.0.0.1";

app.listen({ port, hostname }, ({ hostname: host, port: bound }) => {
  console.log(`🦊 Nexus EDU Elysia API  http://${host}:${bound}/api`);
  console.log(`   Health:  http://${host}:${bound}/api/health`);
});

export default app;
