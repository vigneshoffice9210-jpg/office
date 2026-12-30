import { z } from "zod";
import { ApiError, userRoute } from "@/lib/http";
import { send } from "@/lib/chat";
import { fetchGif } from "@/lib/gifs";
import { membership } from "@/lib/matching";
import { prepareChatMedia } from "@/lib/storage";
import { prepareVoice } from "@/lib/voice";

const MAX_BYTES = 8 * 1024 * 1024;
const fields = z.object({ clientKey: z.uuid(), replyTo: z.uuid().nullable(), giphy: z.string().regex(/^[A-Za-z0-9]{1,40}$/, "Choose a GIF from the list.").nullable() });
/** A photo, GIF or voice message from the sender's device, or a GIPHY id that the server downloads itself. */
export const POST = userRoute(async ({ req, user, params }) => {
  if (Number(req.headers.get("content-length") ?? Infinity) > MAX_BYTES + 100_000) throw new ApiError(413, "too_big", "Photos and GIFs can be up to 8 MB.");
  await membership(params.id, user.id);
  const form = await req.formData().catch(() => null), file = form?.get("file");
  const i = fields.parse({ clientKey: form?.get("clientKey"), replyTo: form?.get("replyTo") || null, giphy: form?.get("giphy") || null });
  let input: Buffer;
  if (i.giphy) input = await fetchGif(i.giphy);
  else {
    if (!(file instanceof File) || !file.size) throw new ApiError(400, "no_file", "Choose a photo or GIF to send.");
    if (file.size > MAX_BYTES) throw new ApiError(413, "too_big", "Photos and GIFs can be up to 8 MB.");
    input = Buffer.from(await file.arrayBuffer());
  }
  if (file instanceof File && file.type === "audio/wav") {
    const v = prepareVoice(input);
    return send(params.id, user.id, "voice", JSON.stringify({ seconds: v.seconds, peaks: v.peaks }), i.clientKey, { replyTo: i.replyTo, media: v.data });
  }
  const m = await prepareChatMedia(input);
  return send(params.id, user.id, m.type, JSON.stringify({ w: m.w, h: m.h }), i.clientKey, { replyTo: i.replyTo, media: m.data });
}, { name: "chatmedia", max: 40, seconds: 300 });
