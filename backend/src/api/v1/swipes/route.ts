import { z } from "zod";
import { userRoute } from "@/lib/http";
import { swipe } from "@/lib/matching";
import { readQuota } from "@/lib/quota";
const schema = z.object({ profileId: z.uuid(), action: z.enum(["like", "pass"]) });
/** How many likes and passes are left, or null for no limit. */
export const GET = userRoute(({ user }) => readQuota(user.id));
export const POST = userRoute(async ({ user, body }) => { const i = await body(schema); return swipe(user.id, i.profileId, i.action); }, { name: "swipe", max: 200, seconds: 3600 });
