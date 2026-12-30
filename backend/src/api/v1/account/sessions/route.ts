import { userRoute } from "@/lib/http";
import { decryptOr } from "@/lib/crypto";
import { dropSession } from "@/lib/realtime";
import { db } from "@/lib/db";
export const GET = userRoute(async ({ user }) => (await db.all("SELECT id, device_enc, last_seen_at FROM user_sessions WHERE user_id = ? AND expires_at > NOW(3) ORDER BY last_seen_at DESC", [user.id]))
  .map((s) => ({ id: s.id, device: decryptOr(s.device_enc, `user_sessions.device:${s.id}`), lastSeen: s.last_seen_at, current: s.id === user.sessionId })));
/** Signs out every other device. */
export const DELETE = userRoute(async ({ user }) => {
  const rows = await db.all("SELECT id FROM user_sessions WHERE user_id = ? AND id <> ?", [user.id, user.sessionId]);
  await db.run("DELETE FROM user_sessions WHERE user_id = ? AND id <> ?", [user.id, user.sessionId]);
  rows.forEach((r) => dropSession(r.id));
});
