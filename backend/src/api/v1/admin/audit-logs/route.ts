import { adminRoute } from "@/lib/http";
import { decryptOr, isId } from "@/lib/crypto";
import { db } from "@/lib/db";
export const GET = adminRoute("admin", async ({ req }) => {
  const b = req.address.searchParams.get("before");
  const rows = await db.all(`SELECT l.*, a.email_enc FROM audit_logs l LEFT JOIN admin_users a ON a.id = l.admin_id ${isId(b) ? "WHERE l.id < ?" : ""} ORDER BY l.id DESC LIMIT 100`, isId(b) ? [b] : []);
  return rows.map((r) => ({ id: r.id, action: r.action, entity: r.entity_type, entityId: r.entity_id, details: r.details, at: r.created_at, by: r.admin_id ? decryptOr(r.email_enc, `admin_users.email:${r.admin_id}`) : "system" }));
});
