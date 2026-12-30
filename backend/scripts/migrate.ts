import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

/** Creates the database named in DATABASE_URL if needed, then runs each new file in database/migrations once. */
async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const name = url.pathname.slice(1);
  if (!/^[a-z0-9_]+$/i.test(name)) throw new Error("DATABASE_URL needs a database name made of letters, numbers and underscores.");
  const opts = { host: url.hostname, port: Number(url.port || 3306), user: decodeURIComponent(url.username), password: decodeURIComponent(url.password) };
  const c = await mysql.createConnection({ ...opts, multipleStatements: true, charset: "utf8mb4" });
  await c.query(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await c.query(`USE \`${name}\``);
  await c.query("CREATE TABLE IF NOT EXISTS schema_migrations (file VARCHAR(120) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  const [done] = await c.query("SELECT file FROM schema_migrations");
  const applied = new Set((done as { file: string }[]).map((r) => r.file));
  for (const f of (await readdir("database/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    if (applied.has(f)) continue;
    await c.query(await readFile(`database/migrations/${f}`, "utf8"));
    await c.query("INSERT INTO schema_migrations (file) VALUES (?)", [f]);
    console.log(`Applied ${f}`);
  }
  console.log(`Database ${name} is up to date.`);
  await c.end();
}
main().catch((e) => { console.error(e.message || e.code || e); process.exit(1); });
