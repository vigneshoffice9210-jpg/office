import "dotenv/config";
const production = process.argv.includes("--production");
(process.env as Record<string, string>).NODE_ENV = production ? "production" : "development";

import { createServer } from "node:http";
import path from "node:path";
import next from "next";
import { attachRealtime } from "./src/lib/socket";
import { purgeExpired } from "./src/lib/account";
import { db } from "./src/lib/db";
import { env } from "./src/lib/env";
import { createApi } from "./src/router";

const SECURITY_HEADERS: [string, string][] = [
  ["X-Content-Type-Options", "nosniff"], ["X-Frame-Options", "DENY"], ["Referrer-Policy", "strict-origin-when-cross-origin"],
  ["Permissions-Policy", "camera=(self), microphone=(self), geolocation=()"],
  ...(env.secureCookies ? [["Strict-Transport-Security", "max-age=31536000; includeSubDomains"] as [string, string]] : []),
];

async function main() {
  // Fail at startup, not on the first request, when configuration or the database is missing.
  void [env.encryptionKeys, env.blindIndexKey];
  await db.one("SELECT 1 FROM settings LIMIT 1").catch((e) => {
    throw new Error(`Cannot use the database (${e.code ?? e.message}). Is MySQL running, and have you run "npm run setup"?`);
  });
  const port = Number(process.env.PORT || 3100);
  const api = createApi();
  // One process and one address: /api is answered here, every other address by the pages in ../frontend.
  const app = next({ dev: !production, port, hostname: "localhost", dir: path.join(__dirname, "../frontend") });
  await app.prepare();
  const handle = app.getRequestHandler();
  const server = createServer((req, res) => {
    const fwd = process.env.TRUST_PROXY === "true" ? String(req.headers["x-forwarded-for"] ?? "").split(",").pop()?.trim() : "";
    req.headers["x-oc-ip"] = fwd || req.socket.remoteAddress || "unknown";
    for (const [k, v] of SECURITY_HEADERS) res.setHeader(k, v);
    if (!api(req, res)) handle(req, res);
  });
  attachRealtime(server);
  const purge = () => purgeExpired().catch((e) => console.error("[purge]", e?.code ?? e));
  purge();
  setInterval(purge, 3_600_000).unref();
  server.listen(port, () => console.log(`OfficeCrush is running at ${env.appUrl}`));
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
