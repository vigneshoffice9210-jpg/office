import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { emailIndex, sendCode } from "@/lib/otp";
import { db } from "@/lib/db";
export const POST = publicRoute(async ({ body }) => {
  const { email } = normalizeEmail((await body(z.object({ email: z.string().max(320) }))).email);
  const user = await db.one("SELECT id FROM users WHERE email_bidx = ? AND account_status = 'active'", [emailIndex(email)]);
  // Not awaited: neither timing nor an error may reveal whether the account exists.
  if (user) sendCode("reset", email, { userId: user.id, subject: "Reset your OfficeCrush password", intro: "Use this code to choose a new password." })
    .catch((e) => console.error("[reset mail]", e?.code ?? e?.name));
  return { email };
}, { name: "forgot", max: 10, seconds: 3600 });
