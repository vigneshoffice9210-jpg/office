import { adminRoute } from "@/lib/http";
import { decryptOr } from "@/lib/crypto";
import { db } from "@/lib/db";
export const GET = adminRoute("moderator", async () => (await db.all(
  `SELECT r.*, u.account_status, (SELECT COUNT(*) FROM reports x WHERE x.reported_user_id = r.reported_user_id) total FROM reports r LEFT JOIN users u ON u.id = r.reported_user_id
   ORDER BY r.status = 'open' DESC, r.id DESC LIMIT 100`)).map((r) => ({
  id: r.id, reportedId: r.reported_user_id, reportedStatus: r.account_status, total: Number(r.total), reason: r.reason, status: r.status, resolution: r.resolution, at: r.created_at,
  description: decryptOr(r.description_enc, `reports.description:${r.id}`), evidence: JSON.parse(decryptOr(r.evidence_enc, `reports.evidence:${r.id}`, "[]")) })));
