import { z } from "zod";
import { userRoute } from "@/lib/http";
import { db } from "@/lib/db";
export const PATCH = userRoute(async ({ user, body }) => {
  const { hidden } = await body(z.object({ hidden: z.boolean() }));
  await db.run("UPDATE profiles SET visibility_status = ? WHERE user_id = ?", [hidden ? "hidden" : "visible", user.id]);
});
