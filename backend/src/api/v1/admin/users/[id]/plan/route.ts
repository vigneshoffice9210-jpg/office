import { z } from "zod";
import { adminRoute } from "@/lib/http";
import { PLAN_IDS } from "@/shared/plans";
import { setPlan } from "@/lib/moderation";
export const PATCH = adminRoute("admin", async ({ admin, params, body }) => {
  const i = await body(z.object({ plan: z.enum(PLAN_IDS), reason: z.string().trim().min(5, "Give a short reason. It goes in the audit log.").max(300) }));
  await setPlan(admin.id, params.id, i.plan, i.reason);
});
