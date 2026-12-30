import { createHmac, timingSafeEqual } from "node:crypto";
import { dayOf, rank, settle, type Billing, type PlanId } from "../shared/plans";
import { newId } from "./crypto";
import { db, tx } from "./db";
import { env } from "./env";
import { ApiError, notFound } from "./errors";
import { givePlan, holding, listPlans } from "./plans";
import { isTestKey, razorpay, razorpaySetup, type Keys } from "./razorpay";

/** Test mode only ever works on localhost, so it can't hand out free plans on a real site. */
export async function paymentMode(): Promise<Billing["mode"]> { return (await razorpaySetup()).on ? "razorpay" : env.onLocalhost ? "test" : null; }

/** Members pay on Razorpay's own page. It is sent the plan, the price and our payment id, and nothing about the member. */
export async function checkout(userId: string, planId: PlanId) {
  const mode = await paymentMode(), keys = (await razorpaySetup()).keys;
  if (!mode) throw new ApiError(503, "payments_off", "Payments aren't available yet.");
  const plans = await listPlans(), plan = plans.find((p) => p.id === planId), now = await holding(userId);
  if (!plan || plan.id === "free" || !plan.onSale || plan.price < 100) throw notFound("That plan");
  const mine = plans.find((p) => p.id === now.id)!;
  if (now.id !== "free" && !now.until && rank(now.id) >= rank(plan.id)) throw new ApiError(409, "already_yours", `You already have ${mine.name}, with no end date.`);
  if (rank(now.id) > rank(plan.id)) throw new ApiError(409, "lower_plan", `You have ${mine.name} until ${dayOf(now.until!)}. You can switch to ${plan.name} after that.`);
  const id = newId();
  await db.run("INSERT INTO payments (id, user_id, plan, amount_paise, days, provider, is_test) VALUES (?,?,?,?,?,?,?)", [id, userId, plan.id, plan.price, plan.days, mode, mode === "test" || isTestKey(keys!.keyId) ? 1 : 0]);
  if (mode === "test") return { url: `/app/plans?test=${id}` };
  try {
    const link = await razorpay(keys!, "/payment_links", { amount: plan.price, currency: "INR", accept_partial: false, reference_id: id, description: `OfficeCrush ${plan.name}, ${plan.days} days`, expire_by: Math.floor(Date.now() / 1000) + 30 * 60, reminder_enable: false, notify: { sms: false, email: false }, callback_url: `${env.appUrl}/app/plans?payment=${id}`, callback_method: "get" });
    await db.run("UPDATE payments SET provider_ref = ? WHERE id = ?", [link.id, id]);
    return { url: link.short_url as string };
  } catch (e) { await db.run("UPDATE payments SET status = 'failed' WHERE id = ?", [id]); throw e; }
}

/** Safe to call any number of times: the row lock means one payment changes a plan exactly once. */
async function complete(paymentId: string, providerPaymentId: string | null) {
  await tx(async (t) => {
    const p = await t.one("SELECT * FROM payments WHERE id = ? FOR UPDATE", [paymentId]);
    if (!p || p.status === "paid") return;
    await t.run("UPDATE payments SET status = 'paid', paid_at = NOW(3), provider_payment_id = ? WHERE id = ?", [providerPaymentId, p.id]);
    if (!p.user_id) return; // Account deleted while paying: kept as paid, so staff can refund it.
    const held = await holding(p.user_id, t, true), own = (await listPlans(t)).find((x) => x.id === held.id)!;
    const next = settle(Date.now(), { id: held.id, until: held.until ? +new Date(held.until) : null, daily: own.days ? own.price / own.days : 0 }, { id: p.plan, days: p.days, amount: p.amount_paise });
    await givePlan(p.user_id, next.id, next.until === null ? null : new Date(next.until), next.id !== held.id, t);
  });
}
/** Razorpay's own record decides, never what the browser or a webhook body says. */
async function reconcile(keys: Keys, p: { id: string; provider_ref: string; amount_paise: number }) {
  const link = await razorpay(keys, `/payment_links/${encodeURIComponent(p.provider_ref)}`);
  if (link.status === "paid" && link.reference_id === p.id && link.currency === "INR" && link.amount_paid >= p.amount_paise) await complete(p.id, link.payments?.[0]?.payment_id ?? null);
  else if (link.status === "expired" || link.status === "cancelled") await db.run("UPDATE payments SET status = 'expired' WHERE id = ? AND status = 'created'", [p.id]);
}

/** Unfinished payments are looked up each time, so closing the payment page early still gives the member their plan. */
export async function billing(userId: string): Promise<Billing> {
  // Looked up even while payments are switched off, so one that was already under way still counts.
  const { keys } = await razorpaySetup();
  if (keys) {
    const open = await db.all("SELECT id, provider_ref, amount_paise FROM payments WHERE user_id = ? AND status = 'created' AND provider = 'razorpay' AND provider_ref IS NOT NULL ORDER BY id DESC LIMIT 5", [userId]);
    await Promise.all(open.map((p) => reconcile(keys, p).catch(() => {})));
  }
  const rows = await db.all("SELECT p.*, l.name FROM payments p JOIN plans l ON l.id = p.plan WHERE p.user_id = ? ORDER BY p.id DESC LIMIT 20", [userId]);
  return { mode: await paymentMode(), plans: await listPlans(), current: await holding(userId), payments: rows.map((r) => ({ id: r.id, plan: r.name, amount: r.amount_paise, status: r.status, test: !!r.is_test, at: r.paid_at ?? r.created_at })) };
}
export async function payTest(userId: string, paymentId: string) {
  const p = (await paymentMode()) === "test" && await db.one("SELECT id FROM payments WHERE id = ? AND user_id = ? AND provider = 'test' AND status = 'created'", [paymentId, userId]);
  if (!p) throw notFound("That test payment");
  await complete(p.id, null);
}
export async function webhook(raw: string, signature: string | null): Promise<boolean> {
  const { keys } = await razorpaySetup(), secret = keys?.webhookSecret;
  if (!keys || !secret || !signature) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex")), got = Buffer.from(signature);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  let ref: unknown;
  try { ref = JSON.parse(raw)?.payload?.payment_link?.entity?.id; } catch { return false; }
  const p = typeof ref === "string" && await db.one("SELECT id, provider_ref, amount_paise FROM payments WHERE provider_ref = ?", [ref]);
  if (p) await reconcile(keys, p);
  return true;
}
