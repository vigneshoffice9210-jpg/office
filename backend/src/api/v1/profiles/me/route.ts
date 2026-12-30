import { userRoute } from "@/lib/http";
import { getPreferences, getProfile, photosOf, profileSchema, saveProfile, submitIfComplete, toCard } from "@/lib/profiles";
import { db } from "@/lib/db";
export const GET = userRoute(async ({ user }) => {
  const p = await getProfile(user.id);
  const photos = await db.all("SELECT id, moderation_status status FROM profile_photos WHERE user_id = ? ORDER BY sort_order, id", [user.id]);
  const { displayName, gender, bio, profession, designation, city, countryCode, languages, interests, intention, heightCm, details, dob } = p;
  return { profile: { displayName, gender, bio, profession, designation, city, countryCode, languages, interests, intention, heightCm, details }, dob, photos,
    preview: toCard(p, (await photosOf([user.id])).get(user.id) ?? photos.filter((x) => x.status !== "rejected").map((x) => x.id)), preferences: await getPreferences(user.id) };
});
export const PATCH = userRoute(async ({ user, body }) => {
  await saveProfile(db, user.id, await body(profileSchema));
  await submitIfComplete(user.id);
}, { name: "profile", max: 60, seconds: 3600 });
