import { db, type Db } from "./db";
import { newId } from "./crypto";
/** `details` must not contain personal data: names of actions, reasons and counts only. */
export const audit = (adminId: string | null, action: string, entityType: string, entityId: string | null, details = "", t: Db = db) =>
  t.run("INSERT INTO audit_logs (id, admin_id, action, entity_type, entity_id, details) VALUES (?,?,?,?,?,?)", [newId(), adminId, action, entityType, entityId, details.slice(0, 1000) || null]);
