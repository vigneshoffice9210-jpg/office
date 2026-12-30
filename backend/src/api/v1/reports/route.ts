import { z } from "zod";
import { ApiError, notFound, userRoute } from "@/lib/http";
import { block, membership } from "@/lib/matching";
import { openMessage } from "@/lib/chat";
import { encrypt, newId } from "@/lib/crypto";
import { loadPhoto, savePhoto } from "@/lib/storage";
import { db } from "@/lib/db";

const schema = z.object({
  profileId: z.uuid(), reason: z.enum(["harassment", "fake_profile", "scam", "inappropriate_content", "underage", "other"], "Choose a reason."),
  description: z.string().trim().max(1000, "Use up to 1,000 characters.").default(""),
  conversationId: z.uuid().optional(), includeMessages: z.boolean().default(false), alsoBlock: z.boolean().default(true),
});
/** Moderators never open chats. They see only the messages a reporter chooses to attach here. */
export const POST = userRoute(async ({ user, body }) => {
  const i = await body(schema);
  if (i.profileId === user.id) throw new ApiError(400, "self", "You can't report yourself.");
  if (!(await db.one("SELECT id FROM users WHERE id = ?", [i.profileId]))) throw notFound("That profile");
  const id = newId();
  let evidence: string | null = null;
  if (i.includeMessages && i.conversationId) {
    const m = await membership(i.conversationId, user.id);
    if (m.otherId !== i.profileId) throw notFound("That conversation");
    const rows = await db.all("SELECT * FROM messages WHERE conversation_id = ? AND message_type <> 'call' ORDER BY id DESC LIMIT 20", [i.conversationId]);
    const items = [];
    // Files are copied, so a moderator can still see them if the chat or message is later deleted.
    for (const r of rows.reverse()) {
      const x = openMessage(r, user.id); let photo: string | undefined;
      if (r.media_key) { const copy = newId(); await savePhoto(`${copy}.bin`, await loadPhoto(r.media_key)); photo = copy; }
      items.push({ from: x.mine ? "reporter" : "reported", text: x.text || { photo: "Photo", gif: "GIF", voice: "Voice message" }[x.type as "photo"], photo, voice: x.type === "voice" || undefined, at: x.sentAt });
    }
    evidence = encrypt(JSON.stringify(items), `reports.evidence:${id}`);
  }
  await db.run("INSERT INTO reports (id, reporter_id, reported_user_id, reason, description_enc, evidence_enc) VALUES (?,?,?,?,?,?)",
    [id, user.id, i.profileId, i.reason, i.description ? encrypt(i.description, `reports.description:${id}`) : null, evidence]);
  if (i.alsoBlock) await block(user.id, i.profileId);
}, { name: "report", max: 15, seconds: 3600 });
