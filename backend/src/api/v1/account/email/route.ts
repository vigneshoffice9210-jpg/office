import { z } from "zod";
import { ApiError, userRoute } from "@/lib/http";
import { assertWorkDomain, normalizeEmail, recordDomain } from "@/lib/domains";
import { consumeTicket, emailIndex, readTicket, sendCode, verifyCode } from "@/lib/otp";
import { encrypt } from "@/lib/crypto";
import { verifyPassword } from "@/lib/password";
import { db, tx } from "@/lib/db";
const target = async (raw: string) => {
  const { email, domain } = normalizeEmail(raw);
  await assertWorkDomain(domain);
  return { email, domain };
};
export const POST = userRoute(async ({ user, body }) => {
  const i = await body(z.object({ email: z.string().max(320), password: z.string().max(128) }));
  const u = await db.one("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!(await verifyPassword(u.password_hash, i.password))) throw new ApiError(400, "bad_password", "Your password doesn't match.");
  const { email } = await target(i.email);
  if (!(await db.one("SELECT id FROM users WHERE email_bidx = ?", [emailIndex(email)])))
    await sendCode("email_change", email, { userId: user.id, subject: "Confirm your new work email", intro: "Use this code to move your OfficeCrush account to this address." });
}, { name: "emailchange", max: 10, seconds: 3600 });
export const PATCH = userRoute(async ({ user, body }) => {
  const i = await body(z.object({ email: z.string().max(320), code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") }));
  const { email, domain } = await target(i.email);
  const t = await readTicket("email_change", await verifyCode("email_change", email, i.code, user.id));
  try {
    await tx(async (q) => {
      await consumeTicket(q, t.id);
      await q.run("UPDATE users SET email_enc = ?, email_bidx = ?, company_domain_id = ?, email_verified_at = NOW(3) WHERE id = ?", [encrypt(email, `users.email:${user.id}`), emailIndex(email), await recordDomain(q, domain), user.id]);
    });
  } catch (e: any) { if (e?.code === "ER_DUP_ENTRY") throw new ApiError(409, "exists", "That address can't be used."); throw e; }
}, { name: "emailconfirm", max: 20, seconds: 900 });
