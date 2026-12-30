import { adminRoute } from "@/lib/http";
import { db } from "@/lib/db";
export const GET = adminRoute("moderator", async () => {
  const m = await db.one(`SELECT
    (SELECT COUNT(*) FROM users) members,
    (SELECT COUNT(*) FROM users WHERE last_active_at > DATE_SUB(NOW(3), INTERVAL 7 DAY)) active7,
    (SELECT COUNT(*) FROM profiles WHERE moderation_status = 'approved') approved,
    (SELECT COUNT(*) FROM swipes WHERE action = 'like') likes,
    (SELECT COUNT(*) FROM matches) matches,
    (SELECT COUNT(DISTINCT conversation_id) FROM messages) started,
    (SELECT COUNT(*) FROM calls WHERE answered_at IS NOT NULL) calls,
    (SELECT COUNT(*) FROM company_domains WHERE verification_status = 'approved') domains,
    (SELECT COUNT(*) FROM reports WHERE status = 'open') openReports,
    (SELECT COUNT(*) FROM profiles WHERE needs_review = 1 AND moderation_status IN ('pending','approved')) profilesToReview,
    (SELECT COUNT(*) FROM profile_photos WHERE moderation_status = 'pending') photosToReview`);
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Number(v)]));
});
