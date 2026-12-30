import { z } from "zod";
import { ApiError, limit, publicRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { emailIndex } from "@/lib/otp";
import { verifyPassword } from "@/lib/password";
import { startUserSession } from "@/lib/session";
import { db } from "@/lib/db";

const schema = z.object({ email: z.string().max(320), password: z.string().min(1, "Enter your password.").max(128) });
export const POST = publicRoute(async ({ req, body }) => {
  const i = await body(schema);
  const bidx = emailIndex(normalizeEmail(i.email).email);
  limit(`login:${bidx}`, 10, 900);
  const user = await db.one("SELECT u.id, u.password_hash, u.account_status, d.verification_status ds FROM users u JOIN company_domains d ON d.id = u.company_domain_id WHERE u.email_bidx = ?", [bidx]);
  if (!(await verifyPassword(user?.password_hash, i.password))) throw new ApiError(401, "bad_login", "That email and password don't match.");
  if (user.account_status !== "active") throw new ApiError(403, "suspended", "This account is suspended. Contact support to appeal.");
  if (user.ds !== "approved") throw new ApiError(403, "domain_suspended", "Your email domain is blocked right now, so you can't log in. Contact support for help.");
  const res = Response.json({ data: { ok: true } });
  await startUserSession(res, user.id, req.headers.get("user-agent"));
  return res;
}, { name: "login", max: 50, seconds: 900 });
