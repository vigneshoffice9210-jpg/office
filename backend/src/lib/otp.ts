import { blindIndex, decrypt, encrypt, hashToken, newId, newOtp, newToken, safeEqual } from "./crypto";
import { db, tx } from "./db";
import { ApiError, limit } from "./http";
import { sendMail } from "./mail";

export type Purpose = "signup" | "reset" | "email_change";
const MINUTES = 10, MAX_ATTEMPTS = 5;
export const emailIndex = (email: string) => blindIndex(email, "email");
const codeHash = (id: string, code: string) => blindIndex(`${id}:${code}`, "otp");
const bad = () => new ApiError(400, "bad_code", "That code is wrong or has expired. Check it, or send a new one.");


export async function sendCode(purpose: Purpose, email: string, o: { name?: string; userId?: string; subject: string; intro: string }) {
  const bidx = emailIndex(email);
  limit(`otp:${purpose}:${bidx}`, 5, 3600);
  const id = newId(), code = newOtp();
  // Only the newest code works.
  await db.run("UPDATE email_verifications SET consumed_at = NOW(3) WHERE email_bidx = ? AND purpose = ? AND consumed_at IS NULL AND verified_at IS NULL", [bidx, purpose]);
  await db.run(
    `INSERT INTO email_verifications (id, purpose, email_enc, email_bidx, name_enc, user_id, code_hash, expires_at)
     VALUES (?,?,?,?,?,?,?, DATE_ADD(NOW(3), INTERVAL ? MINUTE))`,
    [id, purpose, encrypt(email, `email_verifications.email:${id}`), bidx, o.name ? encrypt(o.name, `email_verifications.name:${id}`) : null,
      o.userId ?? null, codeHash(id, code), MINUTES]);
  await sendMail(email, o.subject, `${o.intro}\n\nYour code is ${code}\n\nIt works for ${MINUTES} minutes. If you didn't ask for this, ignore this email.`);
}

/** Checks a code and swaps it for a one-time ticket that authorises the next step. */
export async function verifyCode(purpose: Purpose, email: string, code: string, userId?: string): Promise<string> {
  const ok = await tx(async (t) => {
    const row = await t.one(
      `SELECT id, code_hash, attempts, user_id FROM email_verifications WHERE email_bidx = ? AND purpose = ? AND consumed_at IS NULL
       AND verified_at IS NULL AND expires_at > NOW(3) ORDER BY id DESC LIMIT 1 FOR UPDATE`, [emailIndex(email), purpose]);
    if (!row || row.attempts >= MAX_ATTEMPTS || (userId && row.user_id !== userId)) return null;
    if (!safeEqual(row.code_hash, codeHash(row.id, code))) {
      await t.run("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?", [row.id]);
      return null;
    }
    const ticket = newToken();
    await t.run("UPDATE email_verifications SET verified_at = NOW(3), ticket_hash = ?, expires_at = DATE_ADD(NOW(3), INTERVAL 30 MINUTE) WHERE id = ?", [hashToken(ticket), row.id]);
    return ticket;
  });
  if (!ok) throw bad();
  return ok;
}

export async function readTicket(purpose: Purpose, ticket: string | undefined) {
  const row = ticket ? await db.one(
    `SELECT id, email_enc, name_enc, user_id FROM email_verifications WHERE ticket_hash = ? AND purpose = ? AND consumed_at IS NULL AND expires_at > NOW(3)`,
    [hashToken(ticket), purpose]) : null;
  if (!row) throw new ApiError(400, "ticket_expired", "This step has expired. Start again to get a new code.");
  return {
    id: row.id as string, userId: row.user_id as string | null,
    email: decrypt(row.email_enc, `email_verifications.email:${row.id}`),
    name: row.name_enc ? decrypt(row.name_enc, `email_verifications.name:${row.id}`) : "",
  };
}
export async function consumeTicket(t: Pick<typeof db, "run">, id: string) {
  const r = await t.run("UPDATE email_verifications SET consumed_at = NOW(3) WHERE id = ? AND consumed_at IS NULL", [id]);
  if (r.affectedRows !== 1) throw new ApiError(400, "ticket_expired", "This step has expired. Start again to get a new code.");
}
