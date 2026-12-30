import { z } from "zod";
import { adminRoute } from "@/lib/http";
import { setAccountStatus } from "@/lib/moderation";
export const PATCH = adminRoute("admin", async ({ admin, params, body }) => {
  const i = await body(z.object({ status: z.enum(["active", "suspended"]), reason: z.string().trim().min(5, "Give a short reason. It goes in the audit log.").max(300) }));
  await setAccountStatus(admin.id, params.id, i.status, i.reason);
});
