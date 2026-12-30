import { setCookie } from "./web";
import { db } from "./db";
import { encrypt, hashToken, newId, newToken } from "./crypto";
import { env } from "./env";

export interface UserSession { id: string; sessionId: string; companyDomainId: string }
export interface AdminSession { id: string; sessionId: string; role: "moderator" | "admin" | "super_admin"; mfaPassed: boolean }

const USER_DAYS = 14, ADMIN_HOURS = 8;
const cookie = (maxAge: number) => ({ httpOnly: true, secure: env.secureCookies, sameSite: "lax" as const, path: "/", maxAge });

/** The database only ever holds a hash of the session token; status is re-checked on every request. */
export async function getUser(token?: string): Promise<UserSession | null> {
  if (!token) return null;
  const row = await db.one(
    `SELECT s.id sid, s.last_seen_at, u.id, u.company_domain_id FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     JOIN company_domains d ON d.id = u.company_domain_id
     WHERE s.token_hash = ? AND s.expires_at > NOW(3) AND u.account_status = 'active'
       AND d.verification_status = 'approved'`, [hashToken(token)]);
  if (!row) return null;
  if (Date.now() - new Date(row.last_seen_at).getTime() > 5 * 60_000) {
    await db.run("UPDATE user_sessions SET last_seen_at = NOW(3) WHERE id = ?", [row.sid]);
    await db.run("UPDATE users SET last_active_at = NOW(3) WHERE id = ?", [row.id]);
  }
  return { id: row.id, sessionId: row.sid, companyDomainId: row.company_domain_id };
}

export async function startUserSession(res: Response, userId: string, userAgent: string | null) {
  const token = newToken(), id = newId();
  await db.run("INSERT INTO user_sessions (id, user_id, token_hash, device_enc, last_seen_at, expires_at) VALUES (?,?,?,?,NOW(3), DATE_ADD(NOW(3), INTERVAL ? DAY))",
    [id, userId, hashToken(token), encrypt((userAgent ?? "Unknown device").slice(0, 300), `user_sessions.device:${id}`), USER_DAYS]);
  await db.run("UPDATE users SET last_active_at = NOW(3) WHERE id = ?", [userId]);
  setCookie(res, "oc_session", token, cookie(USER_DAYS * 86400));
}

export async function getAdmin(token?: string): Promise<AdminSession | null> {
  if (!token) return null;
  const row = await db.one(
    `SELECT s.id sid, s.mfa_passed, a.id, a.role FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > NOW(3) AND a.status = 'active'`, [hashToken(token)]);
  return row && { id: row.id, sessionId: row.sid, role: row.role, mfaPassed: !!row.mfa_passed };
}
/** mfaPassed=false gives a 10-minute session that can only reach the two-step verification endpoints. */
export async function startAdminSession(res: Response, adminId: string, mfaPassed: boolean) {
  const token = newToken();
  const minutes = mfaPassed ? ADMIN_HOURS * 60 : 10;
  await db.run("INSERT INTO admin_sessions (id, admin_id, token_hash, mfa_passed, expires_at) VALUES (?,?,?,?, DATE_ADD(NOW(3), INTERVAL ? MINUTE))",
    [newId(), adminId, hashToken(token), mfaPassed ? 1 : 0, minutes]);
  setCookie(res, "oc_admin", token, { ...cookie(minutes * 60), sameSite: "strict" });
}
export const clearCookie = (res: Response, name: string) => setCookie(res, name, "", cookie(0));
