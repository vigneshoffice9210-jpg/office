import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
/** Writes .env with fresh keys. Never touches an existing .env, because new keys would make stored data unreadable. */
if (existsSync(".env")) console.log("backend/.env already exists, leaving it alone.");
else {
  writeFileSync(".env", readFileSync(".env.example", "utf8")
    .replace(/^ENCRYPTION_KEYS=$/m, `ENCRYPTION_KEYS=k1:${randomBytes(32).toString("base64")}`)
    .replace(/^BLIND_INDEX_KEY=$/m, `BLIND_INDEX_KEY=${randomBytes(32).toString("base64")}`), { mode: 0o600 });
  console.log("Created backend/.env with new encryption keys. Back it up somewhere safe: without it the database can't be read.");
}
