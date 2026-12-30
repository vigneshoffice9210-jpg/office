import { userRoute } from "@/lib/http";
import { markRead } from "@/lib/chat";
export const POST = userRoute(({ user, params }) => markRead(params.id, user.id));
