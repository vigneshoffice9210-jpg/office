import { userRoute } from "@/lib/http";
import { chats } from "@/lib/chat";
export const GET = userRoute(({ user }) => chats(user.id));
