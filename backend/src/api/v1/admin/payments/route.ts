import { adminRoute } from "@/lib/http";
import { decryptOr } from "@/lib/crypto";
import { db } from "@/lib/db";
/** Latest 100 payments. Test payments never count towards the total. */
export const GET = adminRoute("admin", async () => {
  const sum = await db.one("SELECT COALESCE(SUM(amount_paise), 0) n FROM payments WHERE status = 'paid' AND is_test = 0");
  const rows = await db.all("SELECT p.*, l.name plan_name, f.display_name_enc FROM payments p JOIN plans l ON l.id = p.plan LEFT JOIN profiles f ON f.user_id = p.user_id ORDER BY p.id DESC LIMIT 100");
  return { received: Number(sum.n), rows: rows.map((r) => ({ id: r.id, member: r.user_id ? decryptOr(r.display_name_enc, `profiles.display_name:${r.user_id}`) : "Deleted account", plan: r.plan_name, amount: r.amount_paise, status: r.status, test: !!r.is_test, ref: r.provider_payment_id, at: r.paid_at ?? r.created_at })) };
});
