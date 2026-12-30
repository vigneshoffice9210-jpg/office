import { userRoute } from "@/lib/http";
import { unsend } from "@/lib/chat";
export const DELETE = userRoute(({ user, params }) => unsend(params.id, params.mid, user.id));
