import { z } from "zod";
import { ApiError, userRoute } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/password";
import { passwordSchema } from "@/lib/rules";
import { dropSession } from "@/lib/realtime";
import { db } from "@/lib/db";
export const POST = userRoute(async ({ user, body }) => {
  const i = await body(z.object({ current: z.string().max(128), next: passwordSchema }));
  const u = await db.one("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!(await verifyPassword(u.password_hash, i.current))) throw new ApiError(400, "bad_password", "Your current password doesn't match.");
  await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(i.next), user.id]);
  const rows = await db.all("SELECT id FROM user_sessions WHERE user_id = ? AND id <> ?", [user.id, user.sessionId]);
  await db.run("DELETE FROM user_sessions WHERE user_id = ? AND id <> ?", [user.id, user.sessionId]);
  rows.forEach((r) => dropSession(r.id));
}, { name: "password", max: 10, seconds: 900 });
