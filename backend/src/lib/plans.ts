import type { Holding, Plan, PlanId } from "../shared/plans";
import { db, type Db } from "./db";
import { notFound } from "./errors";

/** SQL for the plan in force now: a paid plan whose time is up counts as free, with nothing to run on a timer. */
export const PLAN_NOW = "IF(u.plan_until IS NULL OR u.plan_until > NOW(3), u.plan, 'free')";
export const listPlans = async (t: Db = db): Promise<Plan[]> =>
  (await t.all("SELECT * FROM plans ORDER BY sort_order")).map((r) => ({ id: r.id, name: r.name, price: r.price_paise, days: r.days, limit: r.swipe_limit, hours: r.swipe_hours, onSale: !!r.on_sale }));

export async function holding(userId: string, t: Db = db, lock = false): Promise<Holding> {
  const u = await t.one(`SELECT ${PLAN_NOW} plan, u.plan_until FROM users u WHERE u.id = ?${lock ? " FOR UPDATE" : ""}`, [userId]);
  if (!u) throw notFound("That member");
  return { id: u.plan as PlanId, until: u.plan === "free" || !u.plan_until ? null : new Date(u.plan_until).toISOString() };
}
/** A new plan starts with a fresh batch of likes, so nobody stays locked by likes used on the old one. */
export const givePlan = (userId: string, plan: PlanId, until: Date | null, fresh: boolean, t: Db = db) =>
  t.run(`UPDATE users SET plan = ?, plan_until = ?${fresh ? ", swipe_count = 0, swipe_batch_at = NULL" : ""} WHERE id = ?`, [plan, until, userId]);
