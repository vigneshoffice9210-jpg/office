import { userRoute } from "@/lib/http";
import { listNotifications } from "@/lib/notify";
import { db } from "@/lib/db";
export const GET = userRoute(({ user }) => listNotifications(user.id));
export const POST = userRoute(async ({ user }) => { await db.run("UPDATE notifications SET read_at = NOW(3) WHERE user_id = ? AND read_at IS NULL", [user.id]); });
