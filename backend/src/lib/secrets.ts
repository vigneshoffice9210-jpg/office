import { decrypt, encrypt } from "./crypto";
import { db } from "./db";
/** Settings that hold passwords or keys: one encrypted JSON value each, entered in the admin console. */
const ctx = (name: string) => `settings.${name}`;
export async function readSecret<T>(name: string): Promise<T | null> {
  const r = await db.one("SELECT setting_value v FROM settings WHERE setting_key = ?", [`${name}_enc`]);
  return r && JSON.parse(decrypt(r.v, ctx(name)));
}
export const writeSecret = (name: string, value: object) => { const v = encrypt(JSON.stringify(value), ctx(name)); return db.run("INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?", [`${name}_enc`, v, v]); };
export const removeSecret = (name: string) => db.run("DELETE FROM settings WHERE setting_key = ?", [`${name}_enc`]);
