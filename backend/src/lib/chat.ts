import type { ChatMessage, ChatSummary } from "../shared/types";
import { decrypt, encrypt, newId } from "./crypto";
import { type Db, db } from "./db";
import { notFound } from "./errors";
import { membership } from "./matching";
import { openProfile, photosOf, PROFILE_SELECT } from "./profiles";
import { emitTo, isOnline } from "./realtime";
import { deletePhoto, loadPhoto, savePhoto } from "./storage";

const ctx = (id: string) => `messages.content:${id}`;
const reactionCtx = (id: string, user: string) => `message_reactions.emoji:${id}:${user}`;
const LABEL: Record<string, string> = { photo: "Photo", gif: "GIF", voice: "Voice message" };

export function openMessage(r: any, viewer: string): ChatMessage {
  const body = decrypt(r.content_enc, ctx(r.id)), type = r.message_type as ChatMessage["type"];
  const data = type === "text" ? null : JSON.parse(body);
  const file = `/api/v1/chats/${r.conversation_id}/messages/${r.id}/media`;
  return { id: r.id, conversationId: r.conversation_id, mine: r.sender_id === viewer, type, text: data ? "" : body, call: type === "call" ? data : undefined,
    media: type === "photo" || type === "gif" ? { src: data.sticker ? `/stickers/${data.sticker}.webp` : file, w: data.w, h: data.h } : undefined,
    voice: type === "voice" ? { src: file, seconds: data.seconds, peaks: data.peaks } : undefined,
    reactions: [], sentAt: new Date(r.sent_at).toISOString(), readAt: r.read_at ? new Date(r.read_at).toISOString() : null };
}
const summary = (m: ChatMessage) => (m.call ? `${m.call.kind === "video" ? "Video" : "Voice"} call` : (LABEL[m.type] ?? m.text));

/** Opens rows for one viewer, with their reactions and the message each one replies to. */
async function present(rows: any[], viewer: string): Promise<ChatMessage[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id as string), replies = rows.map((r) => r.reply_to_id).filter(Boolean) as string[];
  const [reactions, quoted] = await Promise.all([db.all("SELECT * FROM message_reactions WHERE message_id IN (?)", [ids]), replies.length ? db.all("SELECT * FROM messages WHERE id IN (?)", [replies]) : []]);
  return rows.map((r) => {
    const q = r.reply_to_id && quoted.find((x) => x.id === r.reply_to_id && x.conversation_id === r.conversation_id), o = q && openMessage(q, viewer);
    return { ...openMessage(r, viewer), reply: !r.reply_to_id ? null : o ? { id: o.id, mine: o.mine, text: summary(o).slice(0, 140) } : { id: "", mine: false, text: "Message unavailable" },
      reactions: reactions.filter((x) => x.message_id === r.id).map((x) => ({ emoji: decrypt(x.emoji_enc, reactionCtx(x.message_id, x.user_id)), mine: x.user_id === viewer })) };
  });
}

interface Extra { replyTo?: string | null; media?: Buffer }
/** Saves before broadcasting. `clientKey` makes a retried send return the first copy instead of a duplicate. */
export async function addMessage(conversationId: string, senderId: string, otherId: string, type: ChatMessage["type"], body: string, clientKey: string, x: Extra = {}) {
  const id = newId(), key = x.media ? `${id}.bin` : null;
  const replyTo = x.replyTo && (await db.one("SELECT id FROM messages WHERE id = ? AND conversation_id = ? AND message_type <> 'call'", [x.replyTo, conversationId])) ? x.replyTo : null;
  if (key) await savePhoto(key, x.media!);
  let added = false;
  try {
    added = !!(await db.run("INSERT IGNORE INTO messages (id, conversation_id, sender_id, client_key, message_type, content_enc, media_key, reply_to_id) VALUES (?,?,?,?,?,?,?,?)",
      [id, conversationId, senderId, clientKey, type, encrypt(body, ctx(id)), key, replyTo])).affectedRows;
  } finally { if (key && !added) await deletePhoto(key); }
  const row = await db.one("SELECT * FROM messages WHERE sender_id = ? AND client_key = ?", [senderId, clientKey]);
  if (!row || row.conversation_id !== conversationId) throw notFound("That conversation");
  const [mine] = await present([row], senderId);
  if (added) {
    await db.run("UPDATE conversations SET last_message_at = NOW(3) WHERE id = ?", [conversationId]);
    emitTo(otherId, "message:new", (await present([row], otherId))[0]);
    emitTo(senderId, "message:new", mine);
  }
  return mine;
}
/** A message in a chat the caller belongs to. Everything below goes through this check. */
async function messageIn(conversationId: string, messageId: string, userId: string) {
  const m = await membership(conversationId, userId);
  const row = await db.one("SELECT * FROM messages WHERE id = ? AND conversation_id = ?", [messageId, conversationId]);
  if (!row) throw notFound("That message");
  return { row, otherId: m.otherId };
}
export async function loadMedia(conversationId: string, messageId: string, userId: string) {
  const { row } = await messageIn(conversationId, messageId, userId);
  if (!row.media_key) throw notFound("That photo");
  return loadPhoto(row.media_key);
}
export async function react(conversationId: string, messageId: string, userId: string, emoji: string | null) {
  const { row, otherId } = await messageIn(conversationId, messageId, userId);
  if (row.message_type === "call") throw notFound("That message");
  if (emoji) { const enc = encrypt(emoji, reactionCtx(messageId, userId)); await db.run("INSERT INTO message_reactions (message_id, user_id, emoji_enc) VALUES (?,?,?) ON DUPLICATE KEY UPDATE emoji_enc = ?", [messageId, userId, enc, enc]); }
  else await db.run("DELETE FROM message_reactions WHERE message_id = ? AND user_id = ?", [messageId, userId]);
  const [mine] = await present([row], userId);
  emitTo(otherId, "message:update", (await present([row], otherId))[0]); emitTo(userId, "message:update", mine);
  return mine;
}
/** Removes the sender's own message for both people. */
export async function unsend(conversationId: string, messageId: string, userId: string) {
  const { row, otherId } = await messageIn(conversationId, messageId, userId);
  if (row.sender_id !== userId || row.message_type === "call") throw notFound("That message");
  await db.run("DELETE FROM messages WHERE id = ?", [messageId]);
  if (row.media_key) await deletePhoto(row.media_key);
  for (const u of [userId, otherId]) emitTo(u, "message:gone", { conversationId, id: messageId });
}
/** Files belonging to messages that are about to be deleted. `where` is a fixed string from this codebase, never input. */
export const mediaKeys = async (where: string, params: unknown[], t: Db = db) => (await t.all(`SELECT msg.media_key k FROM messages msg JOIN conversations c ON c.id = msg.conversation_id JOIN matches m ON m.id = c.match_id WHERE msg.media_key IS NOT NULL AND ${where}`, params as any)).map((r) => r.k as string);
export async function send(conversationId: string, userId: string, type: "text" | "photo" | "gif" | "voice", body: string, clientKey: string, x: Extra = {}) {
  const m = await membership(conversationId, userId);
  return addMessage(conversationId, userId, m.otherId, type, body, clientKey, x);
}
export async function history(conversationId: string, userId: string, before: string | null, size = 40) {
  await membership(conversationId, userId);
  const rows = await db.all(`SELECT * FROM messages WHERE conversation_id = ? ${before ? "AND id < ?" : ""} ORDER BY id DESC LIMIT ?`,
    before ? [conversationId, before, size + 1] : [conversationId, size + 1]);
  const more = rows.length > size;
  const page = rows.slice(0, size);
  return { messages: await present([...page].reverse(), userId), cursor: more ? (page[page.length - 1].id as string) : null };
}
export async function markRead(conversationId: string, userId: string) {
  const m = await membership(conversationId, userId);
  const r = await db.run("UPDATE messages SET read_at = NOW(3) WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL", [conversationId, m.otherId]);
  if (r.affectedRows) emitTo(m.otherId, "message:read", { conversationId, at: new Date().toISOString() });
}
export async function chats(userId: string): Promise<ChatSummary[]> {
  const rows = await db.all(
    `SELECT c.id, m.id match_id, m.matched_at, IF(m.user_one_id = ?, m.user_two_id, m.user_one_id) other,
       (SELECT x.id FROM messages x WHERE x.conversation_id = c.id ORDER BY x.id DESC LIMIT 1) last_id,
       (SELECT COUNT(*) FROM messages x WHERE x.conversation_id = c.id AND x.read_at IS NULL AND x.sender_id <> ?) unread
     FROM matches m JOIN conversations c ON c.match_id = m.id
     WHERE (m.user_one_id = ? OR m.user_two_id = ?) AND m.status = 'active' ORDER BY COALESCE(c.last_message_at, m.matched_at) DESC LIMIT 200`,
    [userId, userId, userId, userId]);
  if (!rows.length) return [];
  const others = rows.map((r) => r.other as string);
  const people = new Map((await db.all(`${PROFILE_SELECT} WHERE p.user_id IN (?) AND u.account_status = 'active'`, [others])).map((r) => [r.user_id as string, openProfile(r)]));
  const photos = await photosOf(others);
  const lastIds = rows.map((r) => r.last_id).filter(Boolean) as string[];
  const lasts = new Map((lastIds.length ? await db.all("SELECT * FROM messages WHERE id IN (?)", [lastIds]) : []).map((r) => [r.id, openMessage(r, userId)]));
  return rows.filter((r) => people.has(r.other)).map((r) => {
    const l = lasts.get(r.last_id);
    return {
      id: r.id, matchId: r.match_id, matchedAt: new Date(r.matched_at).toISOString(), unread: Number(r.unread), online: isOnline(r.other),
      person: { id: r.other, displayName: people.get(r.other)!.displayName, photo: photos.get(r.other)?.[0] ?? null },
      last: l ? { text: summary(l), mine: l.mine, at: l.sentAt } : null,
    };
  });
}
