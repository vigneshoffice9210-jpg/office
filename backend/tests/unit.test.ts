import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
process.env.ENCRYPTION_KEYS = `new:${randomBytes(32).toString("base64")},old:${randomBytes(32).toString("base64")}`;
process.env.BLIND_INDEX_KEY = randomBytes(32).toString("base64");
import { blindIndex, decrypt, decryptBytes, encrypt, encryptBytes, newId } from "../src/lib/crypto";
import { isPublicDomain, normalizeDomain, normalizeEmail } from "../src/lib/domains";
import { DEFAULT_PREFERENCES, extrasOn, fitsExtras } from "../src/shared/filters";
import { settle } from "../src/shared/plans";
import { waitText } from "../src/shared/quota";
import { ageOn } from "../src/lib/profiles";

test("encryption round-trips, is random, and is bound to its row", () => {
  const a = encrypt("Coffee? ☕", "messages.content:1"), b = encrypt("Coffee? ☕", "messages.content:1");
  assert.equal(decrypt(a, "messages.content:1"), "Coffee? ☕");
  assert.notEqual(a, b);
  assert.throws(() => decrypt(a, "messages.content:2"));
  const p = a.split("."); p[3] = (p[3][0] === "A" ? "B" : "A") + p[3].slice(1);
  assert.throws(() => decrypt(p.join("."), "messages.content:1"));
  const bytes = randomBytes(5000);
  assert.deepEqual(decryptBytes(encryptBytes(bytes, "photo:x"), "photo:x"), bytes);
});
test("blind indexes are scoped", () => { assert.equal(blindIndex("a", "x"), blindIndex("a", "x")); assert.notEqual(blindIndex("a", "x"), blindIndex("a", "y")); });
test("ids increase", () => { const ids = Array.from({ length: 9000 }, newId); assert.deepEqual([...ids].sort(), ids); assert.equal(new Set(ids).size, ids.length); });
test("domains are normalised and personal providers refused", () => {
  assert.equal(normalizeDomain("Bücher.Example"), "xn--bcher-kva.example");
  assert.equal(normalizeEmail(" Ava@ACME.com. ").email, "ava@acme.com");
  for (const d of ["yahoo.com.au", "outlook.es", "live.nl", "hotmail.co.nz", "x.mailinator.com"]) assert.ok(isPublicDomain(d), d);
  for (const d of ["microsoft.com", "tcs.com", "infosys.com", "live-events.com", "yahoo-inc.com", "bbc.co.uk"]) assert.ok(!isPublicDomain(d), d);
  assert.ok(isPublicDomain("gmail.com") && isPublicDomain("mail.yahoo.com") && !isPublicDomain("acme.com"));
  for (const bad of ["x@", "@a.com", "a@b", "a b@c.com", "a@-x.com", "a\r\nb@c.com"]) assert.throws(() => normalizeEmail(bad), bad);
});
test("optional filters: any choice within one, all across several, blanks don't fit", () => {
  const who = { intention: "open", interests: ["Coffee"], languages: ["Tamil"], heightCm: 170, details: { smoking: "never" }, bio: "Hi", photoCount: 2, activeDays: 3, joinedDays: 40 }, blank = { ...who, heightCm: null, details: {}, bio: " ", activeDays: null };
  const fits = (p: object, o = who as any) => fitsExtras({ ...DEFAULT_PREFERENCES, ...p }, o);
  assert.ok(fits({}, blank)); assert.equal(extrasOn(DEFAULT_PREFERENCES), 0);
  for (const p of [{ interests: ["Yoga", "Coffee"] }, { languages: ["Tamil"] }, { minHeight: 170 }, { maxHeight: 170 }, { details: { smoking: ["never", "social"] } }, { minPhotos: 2 }, { hasBio: true }, { activeWeek: true }]) { assert.ok(fits(p), JSON.stringify(p)); assert.equal(extrasOn({ ...DEFAULT_PREFERENCES, ...p }), 1); }
  for (const p of [{ interests: ["Yoga"] }, { intentions: ["casual"] }, { minHeight: 171 }, { maxHeight: 169 }, { details: { smoking: ["never"], diet: ["vegan"] } }, { minPhotos: 3 }, { newMembers: true }]) assert.ok(!fits(p), JSON.stringify(p));
  for (const p of [{ minHeight: 150 }, { details: { smoking: ["never"] } }, { hasBio: true }, { activeWeek: true }]) assert.ok(!fits(p, blank), JSON.stringify(p));
});
test("waits round up", () => { assert.deepEqual([1, 60_000, 3_600_000, 43_199_000, 43_200_000, 5_430_000].map(waitText), ["1 minute", "1 minute", "1 hour", "12 hours", "12 hours", "1 hour 31 minutes"]); });
test("paid time is never lost when plans change", () => {
  const D = 86_400_000, basic = { id: "basic" as const, days: 30, amount: 19900 }, pro = { id: "pro" as const, days: 30, amount: 79600 }, days = (r: { until: number | null }) => r.until === null ? null : Math.round(r.until / D * 100) / 100;
  const go = (h: any, b: typeof basic | typeof pro) => { const r = settle(0, h, b); return [r.id, days(r)]; };
  assert.deepEqual(go({ id: "free", until: null, daily: 0 }, basic), ["basic", 30]);
  assert.deepEqual(go({ id: "basic", until: 10 * D, daily: 19900 / 30 }, basic), ["basic", 40]);
  assert.deepEqual(go({ id: "basic", until: 20 * D, daily: 19900 / 30 }, pro), ["pro", 35]);
  assert.deepEqual(go({ id: "pro", until: 10 * D, daily: 79600 / 30 }, basic), ["pro", 17.5]);
  assert.deepEqual(go({ id: "pro", until: null, daily: 1 }, basic), ["pro", null]); assert.deepEqual(go({ id: "basic", until: null, daily: 1 }, pro), ["pro", 30]);
});
test("age turns over on the birthday", () => { assert.equal(ageOn("2000-06-15", new Date("2018-06-14T12:00:00Z")), 17); assert.equal(ageOn("2000-06-15", new Date("2018-06-15T00:00:00Z")), 18); });
