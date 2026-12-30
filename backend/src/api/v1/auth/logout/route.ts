import { userRoute } from "@/lib/http";
import { clearCookie } from "@/lib/session";
import { dropSession } from "@/lib/realtime";
import { db } from "@/lib/db";
export const POST = userRoute(async ({ user }) => {
  await db.run("DELETE FROM user_sessions WHERE id = ?", [user.sessionId]);
  dropSession(user.sessionId);
  const res = Response.json({ data: { ok: true } });
  clearCookie(res, "oc_session");
  return res;
});
