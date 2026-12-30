import { type ApiRequest } from "@/lib/web";
import { db } from "@/lib/db";
import { notFound, publicRoute } from "@/lib/http";
import { getAdmin, getUser } from "@/lib/session";
import { loadPhoto } from "@/lib/storage";

/** Photos are decrypted per request for: their owner, staff, and signed-in members allowed to see that profile. */
const allowed = async (req: ApiRequest, p: any) => {
  const viewer = await getUser(req.cookies.get("oc_session"));
  if (viewer) {
    if (viewer.id === p.user_id) return true;
    if (p.moderation_status === "approved" && await db.one(
      `SELECT 1 x FROM users u JOIN profiles pr ON pr.user_id = u.id WHERE u.id = ? AND u.account_status = 'active'
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_user_id = u.id) OR (b.blocker_id = u.id AND b.blocked_user_id = ?))
       AND ((pr.visibility_status = 'visible' AND pr.moderation_status = 'approved')
         OR EXISTS (SELECT 1 FROM matches m WHERE m.status = 'active' AND ((m.user_one_id = ? AND m.user_two_id = u.id) OR (m.user_two_id = ? AND m.user_one_id = u.id))))`,
      [p.user_id, viewer.id, viewer.id, viewer.id, viewer.id])) return true;
  }
  return !!(await getAdmin(req.cookies.get("oc_admin")))?.mfaPassed;
};
export const GET = publicRoute(async ({ req, params }) => {
  const p = await db.one("SELECT user_id, storage_key, moderation_status FROM profile_photos WHERE id = ?", [params.id]);
  if (!p || !(await allowed(req, p))) throw notFound("That photo");
  return new Response(new Uint8Array(await loadPhoto(p.storage_key)), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=300", "Content-Security-Policy": "default-src 'none'" } });
});
