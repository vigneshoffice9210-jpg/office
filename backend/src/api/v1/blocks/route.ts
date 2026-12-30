import { z } from "zod";
import { userRoute } from "@/lib/http";
import { block } from "@/lib/matching";
import { getProfile } from "@/lib/profiles";
import { db } from "@/lib/db";
export const GET = userRoute(async ({ user }) => Promise.all((await db.all("SELECT blocked_user_id id, created_at FROM blocks WHERE blocker_id = ? ORDER BY created_at DESC LIMIT 200", [user.id]))
  .map(async (b) => ({ id: b.id, displayName: (await getProfile(b.id)).displayName, at: b.created_at }))));
export const POST = userRoute(async ({ user, body }) => block(user.id, (await body(z.object({ profileId: z.uuid() }))).profileId), { name: "block", max: 60, seconds: 3600 });
