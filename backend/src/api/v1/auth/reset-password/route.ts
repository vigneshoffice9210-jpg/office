import { z } from "zod";
import { ApiError, publicRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { consumeTicket, readTicket, verifyCode } from "@/lib/otp";
import { hashPassword } from "@/lib/password";
import { passwordSchema } from "@/lib/rules";
import { dropUser } from "@/lib/realtime";
import { tx } from "@/lib/db";
const schema = z.object({ email: z.string().max(320), code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code."), password: passwordSchema });
export const POST = publicRoute(async ({ body }) => {
  const i = await body(schema);
  const t = await readTicket("reset", await verifyCode("reset", normalizeEmail(i.email).email, i.code));
  if (!t.userId) throw new ApiError(400, "bad_code", "That code is wrong or has expired.");
  const hash = await hashPassword(i.password);
  await tx(async (q) => {
    await consumeTicket(q, t.id);
    await q.run("UPDATE users SET password_hash = ? WHERE id = ?", [hash, t.userId!]);
    await q.run("DELETE FROM user_sessions WHERE user_id = ?", [t.userId!]);
  });
  dropUser(t.userId);
}, { name: "reset", max: 20, seconds: 900 });
