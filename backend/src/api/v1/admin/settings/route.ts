import { z } from "zod";
import { adminRoute } from "@/lib/http";
import { audit } from "@/lib/audit";
import { reviewRequired } from "@/lib/profiles";
import { db } from "@/lib/db";
export const GET = adminRoute("admin", async () => ({ requireProfileReview: await reviewRequired() }));
export const PATCH = adminRoute("super_admin", async ({ admin, body }) => {
  const v = String((await body(z.object({ requireProfileReview: z.boolean() }))).requireProfileReview);
  await db.run("INSERT INTO settings (setting_key, setting_value) VALUES ('require_profile_review', ?) ON DUPLICATE KEY UPDATE setting_value = ?", [v, v]);
  await audit(admin.id, "settings.require_profile_review", "settings", null, v);
});
