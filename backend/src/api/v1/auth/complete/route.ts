import { setCookie } from "@/lib/web";
import { z } from "zod";
import { ApiError, publicRoute } from "@/lib/http";
import { normalizeEmail, recordDomain } from "@/lib/domains";
import { consumeTicket, emailIndex, readTicket } from "@/lib/otp";
import { encrypt, newId } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { createProfile, dobSchema } from "@/lib/profiles";
import { startUserSession } from "@/lib/session";
import { tx } from "@/lib/db";
import { POLICY_VERSION } from "@/shared/options";
import { passwordSchema } from "@/lib/rules";

const schema = z.object({ name: z.string().trim().min(2, "Enter your name.").max(40, "Use up to 40 characters."), password: passwordSchema, dob: dobSchema, accept: z.literal(true, "Accept the terms and privacy policy to continue.") });

export const POST = publicRoute(async ({ req, body }) => {
  const i = await body(schema);
  const ticket = await readTicket("signup", req.cookies.get("oc_signup"));
  const { domain } = normalizeEmail(ticket.email), userId = newId(), hash = await hashPassword(i.password);
  try {
    await tx(async (t) => {
      await consumeTicket(t, ticket.id);
      await t.run("INSERT INTO users (id, email_enc, email_bidx, password_hash, company_domain_id, email_verified_at) VALUES (?,?,?,?,?,NOW(3))",
        [userId, encrypt(ticket.email, `users.email:${userId}`), emailIndex(ticket.email), hash, await recordDomain(t, domain)]);
      await createProfile(t, userId, i.name, i.dob);
      for (const type of ["terms", "privacy", "age_18"])
        await t.run("INSERT INTO user_consents (id, user_id, consent_type, policy_version) VALUES (?,?,?,?)", [newId(), userId, type, POLICY_VERSION]);
    });
  } catch (e: any) {
    if (e?.code === "ER_DUP_ENTRY") throw new ApiError(409, "exists", "This email already has an account. Log in instead.");
    throw e;
  }
  const res = Response.json({ data: { ok: true } });
  await startUserSession(res, userId, req.headers.get("user-agent"));
  setCookie(res, "oc_signup", "", { path: "/api/v1/auth", maxAge: 0 });
  return res;
}, { name: "complete", max: 30, seconds: 3600 });
