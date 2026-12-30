import { z } from "zod";
import { ApiError, userRoute } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import { deleteAccount } from "@/lib/account";
import { clearCookie } from "@/lib/session";
import { db } from "@/lib/db";
export const POST = userRoute(async ({ user, body }) => {
  const i = await body(z.object({ password: z.string().max(128) }));
  const u = await db.one("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!(await verifyPassword(u.password_hash, i.password))) throw new ApiError(400, "bad_password", "Your password doesn't match.");
  await deleteAccount(user.id);
  const res = Response.json({ data: { ok: true } });
  clearCookie(res, "oc_session");
  return res;
}, { name: "delete", max: 10, seconds: 900 });
