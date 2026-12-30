import { userRoute } from "@/lib/http";
import { preferencesSchema, savePreferences, submitIfComplete } from "@/lib/profiles";
import { db } from "@/lib/db";
export const PATCH = userRoute(async ({ user, body }) => {
  await savePreferences(db, user.id, await body(preferencesSchema));
  await submitIfComplete(user.id);
});
