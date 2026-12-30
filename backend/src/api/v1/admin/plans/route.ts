import { z } from "zod";
import { adminRoute, ApiError } from "@/lib/http";
import { audit } from "@/lib/audit";
import { paymentMode } from "@/lib/billing";
import { listPlans } from "@/lib/plans";
import { db } from "@/lib/db";
import { PLAN_IDS } from "@/shared/plans";
const whole = (min: number, max: number, msg: string) => z.number("Enter a number.").int("Enter a whole number.").min(min, msg).max(max, msg);
const schema = z.object({
  id: z.enum(PLAN_IDS), name: z.string().trim().min(2, "Enter a name.").max(30, "Use up to 30 characters."),
  price: whole(0, 100_000, "Enter a price up to ₹1,00,000."), days: whole(0, 366, "Enter 1 to 366 days."),
  limit: whole(0, 1000, "Enter 1 to 1,000."), hours: whole(1, 168, "Enter 1 to 168 hours."), onSale: z.boolean(),
});
export const GET = adminRoute("admin", async () => ({ mode: await paymentMode(), plans: await listPlans() }));
/** `price` arrives in rupees. People who already paid keep the days they bought; new limits apply to everyone on the plan. */
export const PATCH = adminRoute("super_admin", async ({ admin, body }) => {
  const p = await body(schema), free = p.id === "free";
  if (!free && (p.price < 1 || p.days < 1)) throw new ApiError(400, "invalid", "A paid plan needs a price of at least ₹1 and at least 1 day.");
  await db.run("UPDATE plans SET name = ?, price_paise = ?, days = ?, swipe_limit = ?, swipe_hours = ?, on_sale = ? WHERE id = ?", [p.name, free ? 0 : p.price * 100, free ? 0 : p.days, p.limit, p.hours, free || p.onSale, p.id]);
  await audit(admin.id, "plan.update", "plan", null, `${p.id}: ₹${free ? 0 : p.price}, ${p.days} days, ${p.limit || "unlimited"} likes, ${p.hours} h wait${free || p.onSale ? "" : ", not on sale"}`);
});
