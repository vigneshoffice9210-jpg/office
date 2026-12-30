import { ApiError, notFound, userRoute } from "@/lib/http";
import { db, tx } from "@/lib/db";
import { deletePhoto } from "@/lib/storage";
export const DELETE = userRoute(async ({ user, params }) => {
  const key = await tx(async (t) => {
    await t.one("SELECT id FROM users WHERE id = ? FOR UPDATE", [user.id]);
    const p = await t.one("SELECT storage_key FROM profile_photos WHERE id = ? AND user_id = ?", [params.id, user.id]);
    if (!p) throw notFound("That photo");
    const left = await t.one("SELECT COUNT(*) n FROM profile_photos WHERE user_id = ? AND id <> ? AND moderation_status <> 'rejected'", [user.id, params.id]);
    const st = await t.one("SELECT moderation_status s FROM profiles WHERE user_id = ?", [user.id]);
    if (!Number(left.n) && st.s !== "incomplete") throw new ApiError(400, "last_photo", "Add another photo before removing this one.");
    await t.run("DELETE FROM profile_photos WHERE id = ?", [params.id]);
    return p.storage_key as string;
  });
  await deletePhoto(key);
});
/** Make this the main photo. */
export const PATCH = userRoute(async ({ user, params }) => {
  if (!(await db.one("SELECT id FROM profile_photos WHERE id = ? AND user_id = ?", [params.id, user.id]))) throw notFound("That photo");
  await db.run("UPDATE profile_photos SET sort_order = IF(id = ?, 0, LEAST(sort_order + 1, 200)) WHERE user_id = ?", [params.id, user.id]);
});
