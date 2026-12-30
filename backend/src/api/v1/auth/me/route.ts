import { userRoute } from "@/lib/http";
import { getMe } from "@/lib/profiles";
export const GET = userRoute(({ user }) => getMe(user.id));
