import { ApiError, userRoute } from "@/lib/http";
import { deletePhoto, preparePhoto, savePhoto } from "@/lib/storage";
import { newId } from "@/lib/crypto";
import { reviewRequired, submitIfComplete } from "@/lib/profiles";
import { tx } from "@/lib/db";
import { MAX_PHOTOS } from "@/shared/options";

const MAX_BYTES = 8 * 1024 * 1024;
export const POST = userRoute(async ({ req, user }) => {
  if (Number(req.headers.get("content-length") ?? Infinity) > MAX_BYTES + 100_000) throw new ApiError(413, "too_big", "Photos can be up to 8 MB.");
  const f = (await req.formData().catch(() => null))?.get("photo");
  if (!(f instanceof File) || !f.size) throw new ApiError(400, "no_file", "Choose a photo to upload.");
  if (f.size > MAX_BYTES) throw new ApiError(413, "too_big", "Photos can be up to 8 MB.");
  const data = await preparePhoto(Buffer.from(await f.arrayBuffer()));
  const id = newId(), key = `${id}.bin`;
  const status = (await reviewRequired()) ? "pending" : "approved";
  await savePhoto(key, data);
  try {
    await tx(async (t) => {
      await t.one("SELECT id FROM users WHERE id = ? FOR UPDATE", [user.id]);
      const c = await t.one("SELECT COUNT(*) n, COALESCE(MAX(sort_order), -1) s FROM profile_photos WHERE user_id = ?", [user.id]);
      if (Number(c.n) >= MAX_PHOTOS) throw new ApiError(400, "too_many", `You can have up to ${MAX_PHOTOS} photos. Remove one first.`);
      await t.run("INSERT INTO profile_photos (id, user_id, storage_key, sort_order, moderation_status) VALUES (?,?,?,?,?)", [id, user.id, key, Number(c.s) + 1, status]);
    });
  } catch (e) { await deletePhoto(key); throw e; }
  await submitIfComplete(user.id);
  return { id, status };
}, { name: "photo", max: 30, seconds: 3600 });
