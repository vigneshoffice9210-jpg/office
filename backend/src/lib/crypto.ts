import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Field encryption: AES-256-GCM through Node's crypto, with a fresh 96-bit IV per value.
 * `context` (table.column:rowId) is authenticated, so ciphertext copied to another row or column fails to decrypt.
 * Stored as `keyId.iv.tag.ciphertext`, all base64url. The key id allows rotation: new keys go first in ENCRYPTION_KEYS.
 */
let ring: { primary: string; keys: Map<string, Buffer> } | null = null;
function keyring() {
  if (ring) return ring;
  const keys = new Map<string, Buffer>();
  let primary = "";
  for (const part of env.encryptionKeys.split(",")) {
    const i = part.indexOf(":");
    const id = part.slice(0, i).trim();
    const key = Buffer.from(part.slice(i + 1).trim(), "base64");
    if (!/^[a-z0-9]+$/i.test(id) || key.length !== 32) throw new Error("ENCRYPTION_KEYS must be id:base64 pairs of 32-byte keys.");
    keys.set(id, key);
    primary ||= id;
  }
  return (ring = { primary, keys });
}

export function encryptBytes(data: Buffer, context: string): Buffer {
  const { primary, keys } = keyring();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keys.get(primary)!, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(data), c.final()]);
  const id = Buffer.from(primary);
  return Buffer.concat([Buffer.from([id.length]), id, iv, c.getAuthTag(), body]);
}
export function decryptBytes(blob: Buffer, context: string): Buffer {
  const n = blob[0];
  const key = keyring().keys.get(blob.subarray(1, 1 + n).toString());
  if (!key) throw new Error("Unknown encryption key id");
  const o = 1 + n;
  const d = createDecipheriv("aes-256-gcm", key, blob.subarray(o, o + 12), { authTagLength: 16 });
  d.setAAD(Buffer.from(context));
  d.setAuthTag(blob.subarray(o + 12, o + 28));
  return Buffer.concat([d.update(blob.subarray(o + 28)), d.final()]);
}

export function encrypt(text: string, context: string): string {
  const { primary, keys } = keyring();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keys.get(primary)!, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [primary, iv.toString("base64url"), c.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}
export function decrypt(stored: string, context: string): string {
  const [id, iv, tag, body] = stored.split(".");
  const key = keyring().keys.get(id);
  if (!key || !iv || !tag || body === undefined) throw new Error("Unreadable ciphertext");
  const d = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 });
  d.setAAD(Buffer.from(context));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
}
export const decryptOr = (stored: string | null | undefined, context: string, fallback = "") =>
  stored ? decrypt(stored, context) : fallback;

/** Keyed hash for equality lookups on encrypted values. `scope` keeps the same value in two columns from matching. */
export const blindIndex = (value: string, scope: string) =>
  createHmac("sha256", Buffer.from(env.blindIndexKey, "base64")).update(`${scope}\0${value}`).digest("hex");

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** UUIDv7: time-ordered, so primary keys insert in order and can be used as a history cursor. */
let lastMs = 0, seq = 0;
export function newId(): string {
  let ms = Date.now();
  if (ms <= lastMs) { ms = lastMs; seq++; if (seq > 0xfff) { seq = 0; ms = ++lastMs; } } else { seq = 0; lastMs = ms; }
  const h = ms.toString(16).padStart(12, "0");
  const r = randomBytes(8);
  r[0] = (r[0] & 0x3f) | 0x80;
  const x = r.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8)}-7${seq.toString(16).padStart(3, "0")}-${x.slice(0, 4)}-${x.slice(4)}`;
}
export const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
