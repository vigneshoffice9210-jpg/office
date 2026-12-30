import { adminRoute } from "@/lib/http";
import { clearCookie } from "@/lib/session";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
export const GET = adminRoute("moderator", async ({ admin }) => {
  const a = await db.one("SELECT email_enc FROM admin_users WHERE id = ?", [admin.id]);
  return { role: admin.role, email: decrypt(a.email_enc, `admin_users.email:${admin.id}`) };
});
export const DELETE = adminRoute("moderator", async ({ admin }) => {
  await db.run("DELETE FROM admin_sessions WHERE id = ?", [admin.sessionId]);
  const res = Response.json({ data: { ok: true } });
  clearCookie(res, "oc_admin");
  return res;
});
