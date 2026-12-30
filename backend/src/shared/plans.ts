export const PLAN_IDS = ["free", "basic", "medium", "pro"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
/** `price` is in paise. A limit of 0 means no limit. */
export interface Plan { id: PlanId; name: string; price: number; days: number; limit: number; hours: number; onSale: boolean }
export interface Holding { id: PlanId; until: string | null }
export interface PaymentRow { id: string; plan: string; amount: number; status: "created" | "paid" | "expired" | "failed"; test: boolean; at: string }
export interface Billing { mode: "razorpay" | "test" | null; plans: Plan[]; current: Holding; payments: PaymentRow[] }

export const rank = (id: PlanId) => PLAN_IDS.indexOf(id);
export const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });

const DAY = 86_400_000;
/**
 * What a member holds after paying. Paid time is never lost: the same plan is extended, and time left on one plan is
 * converted at the two daily prices when moving to another. A plan staff gave without an end date is never shortened.
 */
export function settle(now: number, held: { id: PlanId; until: number | null; daily: number }, bought: { id: PlanId; days: number; amount: number }): { id: PlanId; until: number | null } {
  const added = bought.days * DAY, fresh = { id: bought.id, until: now + added };
  if (held.id === "free") return fresh;
  const lower = rank(bought.id) < rank(held.id);
  if (held.until === null) return lower || held.id === bought.id ? { id: held.id, until: null } : fresh;
  const left = Math.max(0, held.until - now), daily = bought.amount / bought.days;
  if (held.id === bought.id) return { id: held.id, until: now + left + added };
  if (lower) return { id: held.id, until: now + left + (held.daily ? (added * daily) / held.daily : added) };
  return { id: bought.id, until: now + added + (daily ? (left * held.daily) / daily : 0) };
}
