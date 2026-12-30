import { decrypt, encrypt, newId } from "./crypto";
import { db } from "./db";
import { emitTo } from "./realtime";

export type NotificationType = "match" | "profile_approved" | "profile_rejected" | "photo_rejected" | "missed_call";
export async function notify(userId: string, type: NotificationType, data: Record<string, string>) {
  const id = newId();
  await db.run("INSERT INTO notifications (id, user_id, type, data_enc) VALUES (?,?,?,?)", [id, userId, type, encrypt(JSON.stringify(data), `notifications.data:${id}`)]);
  emitTo(userId, "notification:new", { type });
}
export async function listNotifications(userId: string) {
  const rows = await db.all("SELECT id, type, data_enc, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30", [userId]);
  return rows.map((r) => ({ id: r.id, type: r.type as NotificationType, data: JSON.parse(decrypt(r.data_enc, `notifications.data:${r.id}`)), read: !!r.read_at, at: r.created_at }));
}
