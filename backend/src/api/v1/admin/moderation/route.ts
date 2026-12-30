import { adminRoute } from "@/lib/http";
import { openProfile, PROFILE_SELECT, toCard } from "@/lib/profiles";
import { db } from "@/lib/db";
/** Each entry is one member with something waiting: a new profile, edited text, or new photos. */
export const GET = adminRoute("moderator", async () => {
  const rows = await db.all(`${PROFILE_SELECT} WHERE u.account_status = 'active' AND p.moderation_status IN ('pending','approved') AND (p.needs_review = 1 OR EXISTS (SELECT 1 FROM profile_photos x WHERE x.user_id = p.user_id AND x.moderation_status = 'pending')) ORDER BY p.moderation_status = 'pending' DESC, p.updated_at LIMIT 50`);
  if (!rows.length) return [];
  const photos = await db.all("SELECT id, user_id, moderation_status status FROM profile_photos WHERE user_id IN (?) ORDER BY sort_order, id", [rows.map((r) => r.user_id)]);
  return rows.map((r) => ({ isNew: r.moderation_status === "pending", card: toCard(openProfile(r), []), photos: photos.filter((p) => p.user_id === r.user_id).map((p) => ({ id: p.id, status: p.status })) }));
});
