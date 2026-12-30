import { userRoute } from "@/lib/http";
import { loadMedia } from "@/lib/chat";
import { mediaResponse } from "@/lib/voice";
/** Only the two people in the match can open a chat picture or voice message. */
export const GET = userRoute(async ({ req, user, params }) => mediaResponse(await loadMedia(params.id, params.mid, user.id), req.headers.get("range"), "private, max-age=300"));
