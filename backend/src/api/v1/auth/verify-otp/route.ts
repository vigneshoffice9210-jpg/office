import { setCookie } from "@/lib/web";
import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { verifyCode } from "@/lib/otp";
import { env } from "@/lib/env";

const schema = z.object({ email: z.string().max(320), code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code.") });
export const POST = publicRoute(async ({ body }) => {
  const i = await body(schema);
  const ticket = await verifyCode("signup", normalizeEmail(i.email).email, i.code);
  const res = Response.json({ data: { ok: true } });
  setCookie(res, "oc_signup", ticket, { httpOnly: true, sameSite: "strict", secure: env.secureCookies, path: "/api/v1/auth", maxAge: 1800 });
  return res;
}, { name: "verify", max: 40, seconds: 900 });
