import { z } from "zod";
import { userRoute } from "@/lib/http";
import { react } from "@/lib/chat";
const ONE_EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v");
const schema = z.object({ emoji: z.string().max(40).refine((e) => ONE_EMOJI.test(e), "Choose one emoji.").nullable() });
/** One reaction per person; null takes it back. */
export const PUT = userRoute(async ({ user, params, body }) => react(params.id, params.mid, user.id, (await body(schema)).emoji), { name: "reaction", max: 90, seconds: 60 });
