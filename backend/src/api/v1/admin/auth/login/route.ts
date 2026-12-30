import { z } from "zod";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { ApiError, limit, publicRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { emailIndex } from "@/lib/otp";
import { verifyPassword } from "@/lib/password";
import { startAdminSession } from "@/lib/session";
import { decrypt, encrypt } from "@/lib/crypto";
import { totp } from "@/lib/totp";
import { db } from "@/lib/db";
export const POST = publicRoute(async ({ body }) => {
  const i = await body(z.object({ email: z.string().max(320), password: z.string().max(128) }));
  const { email } = normalizeEmail(i.email);
  limit(`adminlogin:${emailIndex(email)}`, 8, 900);
  const a = await db.one("SELECT * FROM admin_users WHERE email_bidx = ? AND status = 'active'", [emailIndex(email)]);
  if (!(await verifyPassword(a?.password_hash, i.password))) throw new ApiError(401, "bad_login", "That email and password don't match.");
  let enroll: { qr: string; secret: string } | null = null;
  if (!a.totp_enabled) {
    const secret = a.totp_secret_enc ? decrypt(a.totp_secret_enc, `admin_users.totp:${a.id}`) : new OTPAuth.Secret({ size: 20 }).base32;
    if (!a.totp_secret_enc) await db.run("UPDATE admin_users SET totp_secret_enc = ? WHERE id = ?", [encrypt(secret, `admin_users.totp:${a.id}`), a.id]);
    enroll = { secret, qr: await QRCode.toDataURL(totp(secret, email).toString(), { margin: 1, width: 220 }) };
  }
  const res = Response.json({ data: { enroll } }, { headers: { "Cache-Control": "no-store" } });
  await startAdminSession(res, a.id, false);
  return res;
}, { name: "adminlogin", max: 20, seconds: 900 });
