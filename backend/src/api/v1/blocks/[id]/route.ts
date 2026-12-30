import { userRoute } from "@/lib/http";
import { db } from "@/lib/db";
export const DELETE = userRoute(async ({ user, params }) => { await db.run("DELETE FROM blocks WHERE blocker_id = ? AND blocked_user_id = ?", [user.id, params.id]); });
