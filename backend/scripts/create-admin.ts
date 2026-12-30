import "dotenv/config";
import { randomBytes } from "node:crypto";
import { encrypt, newId } from "../src/lib/crypto";
import { closeDb, db } from "../src/lib/db";
import { normalizeEmail } from "../src/lib/domains";
import { emailIndex } from "../src/lib/otp";
import { hashPassword } from "../src/lib/password";
import { audit } from "../src/lib/audit";
/** npm run admin:create -- you@company.com [moderator|admin|super_admin]. Run again for the same email to reset password and two-step. */
async function main() {
  const [raw, role = "super_admin"] = process.argv.slice(2);
  if (!raw || !["moderator", "admin", "super_admin"].includes(role)) throw new Error("Usage: npm run admin:create -- you@company.com [moderator|admin|super_admin]");
  const { email } = normalizeEmail(raw);
  const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
  const old = await db.one("SELECT id FROM admin_users WHERE email_bidx = ?", [emailIndex(email)]);
  const id = old?.id ?? newId();
  if (old) {
    await db.run("UPDATE admin_users SET password_hash = ?, role = ?, totp_enabled = 0, totp_secret_enc = NULL, totp_last_step = 0, status = 'active' WHERE id = ?", [await hashPassword(password), role, id]);
    await db.run("DELETE FROM admin_sessions WHERE admin_id = ?", [id]);
  } else await db.run("INSERT INTO admin_users (id, email_enc, email_bidx, password_hash, role) VALUES (?,?,?,?,?)", [id, encrypt(email, `admin_users.email:${id}`), emailIndex(email), await hashPassword(password), role]);
  await audit(null, old ? "admin.reset" : "admin.create", "admin_user", id, role);
  console.log(`\nAdmin ${old ? "reset" : "created"}\n  Email:    ${email}\n  Password: ${password}\n  Role:     ${role}\n\nLog in at /admin/login and scan the code with an authenticator app.\n`);
}
main().then(closeDb).catch((e) => { console.error(e.message); process.exit(1); });
