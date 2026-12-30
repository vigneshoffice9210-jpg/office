import { db } from "./db";
import { env } from "./env";
import { ApiError } from "./errors";
import { readSecret, removeSecret, writeSecret } from "./secrets";

export interface Keys { keyId: string; keySecret: string; webhookSecret: string }
interface Setup { keys: Keys | null; on: boolean }

/** Keys are entered at /admin/payments and stored encrypted, like member data. */
export async function razorpaySetup(): Promise<Setup> {
  const keys = await readSecret<Keys>("razorpay"), off = keys && await db.one("SELECT 1 x FROM settings WHERE setting_key = 'razorpay_on' AND setting_value = 'false'");
  return { keys, on: !!keys && !off };
}
export const saveKeys = (k: Keys) => writeSecret("razorpay", k);
export const switchRazorpay = (on: boolean) => db.run("INSERT INTO settings (setting_key, setting_value) VALUES ('razorpay_on', ?) ON DUPLICATE KEY UPDATE setting_value = ?", [String(on), String(on)]);
export const removeKeys = () => removeSecret("razorpay");
export const isTestKey = (id: string) => id.startsWith("rzp_test_");

const send = (keys: Keys, path: string, body?: object) => fetch(`${env.razorpayUrl}/v1${path}`, {
  method: body ? "POST" : "GET", signal: AbortSignal.timeout(12_000), body: body && JSON.stringify(body),
  headers: { Authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64")}`, ...(body && { "Content-Type": "application/json" }) },
}).catch(() => null);

export async function razorpay(keys: Keys, path: string, body?: object) {
  const res = await send(keys, path, body), json: any = await res?.json().catch(() => null);
  if (!res?.ok || !json) { console.error("[payments]", res?.status ?? "unreachable", json?.error?.description ?? ""); throw new ApiError(502, "payments_down", "The payment service didn't answer. You haven't been charged. Try again in a minute."); }
  return json;
}
/** Asks Razorpay before saving, so a mistyped key can't switch payments off unnoticed. */
export async function checkKeys(keys: Keys) {
  const res = await send(keys, "/payments?count=1");
  if (res?.status === 401) throw new ApiError(400, "bad_keys", "Razorpay didn't accept this key ID and key secret. Copy both again from the Razorpay dashboard.");
  if (!res?.ok) throw new ApiError(502, "payments_down", "Razorpay didn't answer, so nothing was saved. Try again in a minute.");
}
