import { userRoute } from "@/lib/http";
import { likesReceived } from "@/lib/matching";
export const GET = userRoute(({ user }) => likesReceived(user.id));
