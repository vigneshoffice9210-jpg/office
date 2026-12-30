import { z } from "zod";
import { adminRoute, ApiError } from "@/lib/http";
import { audit } from "@/lib/audit";
import { paymentMode } from "@/lib/billing";
import { env } from "@/lib/env";
import { checkKeys, isTestKey, razorpaySetup, removeKeys, saveKeys, switchRazorpay } from "@/lib/razorpay";
const secret = z.string().trim().max(200, "That's too long.").default("");
const schema = z.object({ on: z.boolean(), keyId: z.string().trim().regex(/^rzp_(test|live)_[A-Za-z0-9]{1,60}$/, "A key ID starts with rzp_test_ or rzp_live_."), keySecret: secret, webhookSecret: secret });

/** Secrets never leave the server: this says only whether they are set. */
export const GET = adminRoute("admin", async () => {
  const { keys, on } = await razorpaySetup();
  return { mode: await paymentMode(), on, saved: !!keys, keyId: keys?.keyId ?? "", hasSecret: !!keys?.keySecret, hasWebhook: !!keys?.webhookSecret, webhookUrl: `${env.appUrl}/api/v1/billing/webhook`, publicSite: env.appUrl.startsWith("https://") };
});
/** An empty secret keeps the saved one, but only while the key ID stays the same. */
export const PUT = adminRoute("super_admin", async ({ admin, body }) => {
  const i = await body(schema), old = (await razorpaySetup()).keys, same = old?.keyId === i.keyId;
  if (!i.keySecret && !same) throw new ApiError(400, "invalid", "Enter the key secret that belongs to this key ID.");
  const keys = { keyId: i.keyId, keySecret: i.keySecret || old!.keySecret, webhookSecret: i.webhookSecret || old?.webhookSecret || "" };
  if (!same || i.keySecret || i.on) await checkKeys(keys);
  await saveKeys(keys); await switchRazorpay(i.on);
  await audit(admin.id, "payments.razorpay", "settings", null, `${isTestKey(i.keyId) ? "test" : "live"} keys, ${i.on ? "on" : "off"}${!same ? ", key ID changed" : ""}${i.keySecret ? ", key secret replaced" : ""}${i.webhookSecret ? ", webhook secret replaced" : ""}`);
});
export const DELETE = adminRoute("super_admin", async ({ admin }) => { await removeKeys(); await audit(admin.id, "payments.razorpay", "settings", null, "keys removed"); });
