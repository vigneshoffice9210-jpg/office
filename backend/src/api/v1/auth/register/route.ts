import { z } from "zod";
import { publicRoute } from "@/lib/http";
import { assertWorkDomain, normalizeEmail } from "@/lib/domains";
import { emailIndex, sendCode } from "@/lib/otp";
import { sendMail } from "@/lib/mail";
import { limit } from "@/lib/http";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const schema = z.object({ email: z.string().max(320) });

export const POST = publicRoute(async ({ body }) => {
  const input = await body(schema);
  const { email, domain } = normalizeEmail(input.email);
  await assertWorkDomain(domain);
  // Same response whether or not the address already has an account; only the mailbox owner learns which.
  if (await db.one("SELECT id FROM users WHERE email_bidx = ?", [emailIndex(email)])) {
    limit(`otp:signup:${emailIndex(email)}`, 5, 3600);
    await sendMail(email, "You already have an OfficeCrush account", `Someone tried to sign up with this address. You already have an account, so log in at ${env.appUrl}/login.\n\nIf this wasn't you, no action is needed.`);
  } else {
    await sendCode("signup", email, { subject: "Your OfficeCrush code", intro: "Use this code to confirm your work email." });
  }
  return { email };
}, { name: "register", max: 20, seconds: 3600 });
