import { waitText, type Quota } from "../shared/quota";
import { db, type Db } from "./db";
import { ApiError } from "./errors";
import { PLAN_NOW } from "./plans";

/** Limits belong to the member's plan and are edited at /admin/plans. Null when the plan has no limit. */
export async function readQuota(userId: string, t: Db = db): Promise<Quota | null> {
  const u = await t.one(`SELECT p.swipe_limit, p.swipe_hours, u.swipe_count n, DATE_ADD(u.swipe_batch_at, INTERVAL p.swipe_hours HOUR) resets_at, DATE_ADD(u.swipe_batch_at, INTERVAL p.swipe_hours HOUR) > NOW(3) live
    FROM users u JOIN plans p ON p.id = ${PLAN_NOW} WHERE u.id = ?`, [userId]);
  if (!u?.swipe_limit) return null;
  const limit = u.swipe_limit as number, hours = u.swipe_hours as number;
  return { limit, hours, left: u.live ? Math.max(0, limit - u.n) : limit, resetsAt: u.live ? new Date(u.resets_at).toISOString() : null };
}
/**
 * Counts one like or pass. The clock starts at the first one and starts again when the last one is used, so running
 * out always means the full wait, and an unfinished batch refills by itself. Call it with the user's row locked.
 */
export async function spendSwipe(userId: string, t: Db): Promise<Quota | null> {
  const q = await readQuota(userId, t);
  if (!q) return null;
  if (!q.left) throw new ApiError(429, "swipe_limit", `You've used your ${q.limit} likes and passes. You can continue in ${waitText(+new Date(q.resetsAt!) - Date.now())}.`);
  await t.run(q.resetsAt ? "UPDATE users SET swipe_count = swipe_count + 1 WHERE id = ?" : "UPDATE users SET swipe_count = 1, swipe_batch_at = NOW(3) WHERE id = ?", [userId]);
  if (q.left === 1) await t.run("UPDATE users SET swipe_batch_at = NOW(3) WHERE id = ?", [userId]);
  return readQuota(userId, t);
}
