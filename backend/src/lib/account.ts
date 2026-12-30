import { db } from "./db";
import { mediaKeys } from "./chat";
import { closeConversation, dropUser } from "./realtime";
import { deletePhoto } from "./storage";
/** Hard delete. Foreign keys remove profile, photos, swipes, matches and messages; reports keep no link to the person. */
export async function deleteAccount(userId: string) {
  const photos = await db.all("SELECT storage_key FROM profile_photos WHERE user_id = ?", [userId]);
  const media = await mediaKeys("(m.user_one_id = ? OR m.user_two_id = ?)", [userId, userId]);
  const convs = await db.all("SELECT c.id, m.user_one_id a, m.user_two_id b FROM conversations c JOIN matches m ON m.id = c.match_id WHERE (m.user_one_id = ? OR m.user_two_id = ?) AND m.status = 'active'", [userId, userId]);
  await db.run("DELETE FROM users WHERE id = ?", [userId]);
  convs.forEach((c) => closeConversation(c.id, [c.a, c.b]));
  dropUser(userId);
  await Promise.all([...photos.map((p) => p.storage_key as string), ...media].map(deletePhoto));
}
/** Hourly clean-up: expired codes and sessions, and chats 30 days after an unmatch or block. */
export async function purgeExpired() {
  await db.run("DELETE FROM email_verifications WHERE expires_at < DATE_SUB(NOW(3), INTERVAL 1 DAY)");
  await db.run("DELETE FROM user_sessions WHERE expires_at < NOW(3)");
  await db.run("DELETE FROM admin_sessions WHERE expires_at < NOW(3)");
  const OLD = "m.status <> 'active' AND m.closed_at < DATE_SUB(NOW(3), INTERVAL 30 DAY)", media = await mediaKeys(OLD, []);
  await db.run(`DELETE msg FROM messages msg JOIN conversations c ON c.id = msg.conversation_id JOIN matches m ON m.id = c.match_id WHERE ${OLD}`);
  await Promise.all(media.map(deletePhoto));
}
