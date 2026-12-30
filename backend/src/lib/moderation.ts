import { audit } from "./audit";
import { db } from "./db";
import { notFound } from "./errors";
import type { PlanId } from "../shared/plans";
import { givePlan } from "./plans";
import { closeConversation, dropUser } from "./realtime";
export async function setAccountStatus(adminId: string, userId: string, status: "active" | "suspended", reason: string) {
  const r = await db.run("UPDATE users SET account_status = ? WHERE id = ?", [status, userId]);
  if (!r.affectedRows) throw notFound("That member");
  if (status === "suspended") {
    await db.run("DELETE FROM user_sessions WHERE user_id = ?", [userId]);
    const convs = await db.all("SELECT c.id FROM conversations c JOIN matches m ON m.id = c.match_id WHERE m.user_one_id = ? OR m.user_two_id = ?", [userId, userId]);
    convs.forEach((c) => closeConversation(c.id, []));
    dropUser(userId);
  }
  await audit(adminId, `user.${status === "active" ? "restore" : "suspend"}`, "user", userId, reason);
}
/** A plan given by staff has no end date. Any paid time left on the old plan ends with it. */
export async function setPlan(adminId: string, userId: string, plan: PlanId, reason: string) {
  if (!(await givePlan(userId, plan, null, true)).affectedRows) throw notFound("That member");
  await audit(adminId, `user.plan_${plan}`, "user", userId, reason);
}
