import { userRoute } from "@/lib/http";
import { membership } from "@/lib/matching";
import { getProfile, photosOf, toCard } from "@/lib/profiles";
import { isOnline } from "@/lib/realtime";
export const GET = userRoute(async ({ user, params }) => {
  const m = await membership(params.id, user.id);
  const [me, other, photos] = await Promise.all([getProfile(user.id), getProfile(m.otherId), photosOf([m.otherId])]);
  return { id: params.id, matchId: m.matchId, online: isOnline(m.otherId), person: toCard(other, photos.get(m.otherId) ?? [], me.interests) };
});
