import { adminRoute } from "@/lib/http";
import { normalizeEmail } from "@/lib/domains";
import { emailIndex } from "@/lib/otp";
import { decrypt } from "@/lib/crypto";
import { PLAN_NOW } from "@/lib/plans";
import { db } from "@/lib/db";
/** Names only: an email needs the reveal route, which logs a reason. Search is by exact email, through the keyed hash. */
export const GET = adminRoute("moderator", async ({ req }) => {
  const q = req.address.searchParams.get("email")?.trim();
  const rows = await db.all(
    `SELECT u.id, u.account_status, ${PLAN_NOW} plan, u.plan_until, u.is_demo, u.created_at, p.display_name_enc, p.moderation_status, d.normalized_domain,
       (SELECT COUNT(*) FROM reports r WHERE r.reported_user_id = u.id) reports
     FROM users u JOIN profiles p ON p.user_id = u.id JOIN company_domains d ON d.id = u.company_domain_id
     ${q ? "WHERE u.email_bidx = ?" : ""} ORDER BY u.id DESC LIMIT 100`, q ? [emailIndex(normalizeEmail(q).email)] : []);
  return rows.map((r) => ({ id: r.id, name: decrypt(r.display_name_enc, `profiles.display_name:${r.id}`), status: r.account_status, plan: r.plan, planUntil: r.plan === "free" ? null : r.plan_until, moderation: r.moderation_status, domain: r.normalized_domain, reports: Number(r.reports), isDemo: !!r.is_demo, joined: r.created_at }));
});
