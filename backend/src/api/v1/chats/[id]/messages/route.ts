import { z } from "zod";
import { userRoute } from "@/lib/http";
import { isId } from "@/lib/crypto";
import { history, send } from "@/lib/chat";
import { isSticker } from "@/shared/stickers";
const base = { clientKey: z.uuid(), replyTo: z.uuid().nullish() };
const schema = z.union([
  z.object({ ...base, sticker: z.string().refine(isSticker, "Choose a GIF from the list.") }),
  z.object({ ...base, text: z.string().trim().min(1, "Write a message first.").max(2000, "Messages can be up to 2,000 characters.") }),
]);
export const GET = userRoute(({ req, user, params }) => { const b = req.address.searchParams.get("before"); return history(params.id, user.id, isId(b) ? b : null); });
export const POST = userRoute(async ({ user, params, body }) => {
  const i = await body(schema);
  return "sticker" in i ? send(params.id, user.id, "gif", JSON.stringify({ sticker: i.sticker, w: 360, h: 360 }), i.clientKey, i) : send(params.id, user.id, "text", i.text, i.clientKey, i);
}, { name: "message", max: 60, seconds: 60 });
