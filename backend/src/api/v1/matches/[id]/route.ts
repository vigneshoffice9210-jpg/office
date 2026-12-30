import { userRoute } from "@/lib/http";
import { unmatch } from "@/lib/matching";
export const DELETE = userRoute(({ user, params }) => unmatch(params.id, user.id));
