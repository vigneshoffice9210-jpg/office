/** End-to-end: starts the built app against its own database (officecrush_test, recreated each run). Needs `npm run build`. */
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { createServer as createTcp, type Socket as Sock } from "node:net";
import path from "node:path";
const path_ = path;
import { after, before, test } from "node:test";
import "dotenv/config";
import mysql from "mysql2/promise";
import sharp from "sharp";
import { io, type Socket } from "socket.io-client";
import { totp } from "../src/lib/totp";

const PORT = 3199, BASE = `http://localhost:${PORT}`, storage = mkdtempSync(path.join(tmpdir(), "oc-test-"));
const dbUrl = new URL(process.env.DATABASE_URL!); dbUrl.pathname = "/officecrush_test";
const envv = { ...process.env, PORT: String(PORT), APP_URL: BASE, DATABASE_URL: dbUrl.href, STORAGE_DIR: storage, RAZORPAY_API_URL: `http://localhost:${PORT + 1}`, ADMIN_PASSWORD: "test-admin-pass-77", ENCRYPTION_KEYS: `t:${randomBytes(32).toString("base64")}`, BLIND_INDEX_KEY: randomBytes(32).toString("base64") };
const tsx = path.resolve("../node_modules/tsx/dist/cli.mjs");
/** Stand-in for Razorpay's payment link API, following its documentation. */
const links = new Map<string, any>(); let sent: any[] = [];
const bank = createServer(async (req, res) => {
  let raw = ""; for await (const x of req) raw += x;
  const reply = (status: number, j: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(j)); };
  const saved = `Basic ${Buffer.from("rzp_test_new:sh2").toString("base64")}`;
  if (req.headers.authorization !== saved && req.headers.authorization !== `Basic ${Buffer.from("rzp_live_x:shh").toString("base64")}`) return reply(401, {});
  if (req.url === "/v1/payments?count=1") return reply(200, { items: [] });
  if (req.method === "POST") { const b = JSON.parse(raw), id = `plink_${links.size + 1}`; sent.push(b); links.set(id, { id, ...b, status: "created", amount_paid: 0, short_url: `https://rzp.io/i/${id}`, payments: null }); return reply(200, links.get(id)); }
  const l = links.get(req.url!.split("/").pop()!); reply(l ? 200 : 400, l ?? {});
});
/** Just enough of a mail server to log in and accept messages. */
const inbox: string[] = [], mailOpen = new Set<Sock>();
const post = createTcp((k) => {
  mailOpen.add(k); k.on("close", () => mailOpen.delete(k)); k.on("error", () => {}); k.write("220 test\r\n"); let buf = "", data = false;
  k.on("data", (d) => {
    buf += d;
    for (let i; (i = buf.indexOf(data ? "\r\n.\r\n" : "\r\n")) >= 0;) {
      const line = buf.slice(0, i); buf = buf.slice(i + (data ? 5 : 2));
      if (data) { inbox.push(line); data = false; k.write("250 ok\r\n"); }
      else if (/^EHLO/i.test(line)) k.write("250-test\r\n250 AUTH PLAIN\r\n");
      else if (/^AUTH PLAIN/i.test(line)) k.write(Buffer.from(line.split(" ")[2] ?? "", "base64").toString() === "\0robot\0mail-pw" ? "235 ok\r\n" : "535 no\r\n");
      else if (/^DATA/i.test(line)) { data = true; k.write("354 go\r\n"); } else k.write(/^QUIT/i.test(line) ? "221 bye\r\n" : "250 ok\r\n");
    }
  });
});
const payAt = (id: string) => Object.assign(links.get(id), { status: "paid", amount_paid: links.get(id).amount, payments: [{ payment_id: `pay_${id}`, status: "captured" }] });
let server: ChildProcess, out = "", sql: mysql.Connection;
const sockets: Socket[] = [];

class Client {
  jar = new Map<string, string>();
  get cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  async raw(p: string, o: { method?: string; body?: unknown; form?: FormData; origin?: string } = {}) {
    const res = await fetch(`${BASE}/api/v1${p}`, { method: o.method ?? (o.body || o.form ? "POST" : "GET"), headers: { origin: o.origin ?? BASE, cookie: this.cookie, ...(o.body ? { "content-type": "application/json" } : {}) }, body: o.form ?? (o.body ? JSON.stringify(o.body) : undefined) });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"), i = kv.indexOf("="); if (kv.slice(i + 1)) this.jar.set(kv.slice(0, i), kv.slice(i + 1)); else this.jar.delete(kv.slice(0, i)); }
    return res;
  }
  async ok(p: string, o = {}) { const r = await this.raw(p, o), j: any = await r.json(); assert.equal(r.status, 200, `${p}: ${JSON.stringify(j)}`); return j.data; }
  async fails(p: string, status: number, code?: string, o = {}) { const r = await this.raw(p, o), j: any = await r.json(); assert.equal(r.status, status, `${p}: ${JSON.stringify(j)}`); if (code) assert.equal(j.error.code, code); }
  socket() { return new Promise<Socket>((ok, no) => { const s = io(BASE, { transports: ["websocket"], extraHeaders: { cookie: this.cookie, origin: BASE }, forceNew: true, reconnection: false }); sockets.push(s); s.on("connect", () => ok(s)); s.on("connect_error", no); }); }
}
const until = async (f: () => unknown, what: string) => { for (let i = 0; i < 200; i++) { const v = await f(); if (v) return v as any; await new Promise((r) => setTimeout(r, 50)); } throw new Error(`Timed out: ${what}`); };
const codeFor = (email: string) => until(() => [...out.matchAll(new RegExp(`To: ${email}[\\s\\S]*?Your code is (\\d{6})`, "g"))].at(-1)?.[1], `code for ${email}`);
const once = (s: Socket, e: string) => new Promise<any>((ok, no) => { const t = setTimeout(() => no(new Error(`no ${e}`)), 5000); s.once(e, (d) => { clearTimeout(t); ok(d); }); });
const picture = async () => { const f = new FormData(); f.set("photo", new File([new Uint8Array(await sharp({ create: { width: 600, height: 750, channels: 3, background: "#ff2e88" } }).withExif({ IFD0: { Copyright: "secret-exif" } }).jpeg().toBuffer())], "a.jpg", { type: "image/jpeg" })); return f; };
const profile = (displayName: string, gender: string) => ({ displayName, gender, bio: "Hello from the test", profession: "Tester", designation: "", city: "Chennai", countryCode: "IN", languages: ["English"], interests: ["Coffee", "Travel", "Films"], intention: "open" });

async function join(name: string, email: string, gender: string) {
  const c = new Client();
  await c.ok("/auth/register", { body: { email } });
  await c.ok("/auth/verify-otp", { body: { email, code: await codeFor(email) } });
  await c.ok("/auth/complete", { body: { name, password: "correct horse battery", dob: "1995-05-05", accept: true } });
  await c.ok("/profiles/photos", { form: await picture() });
  await c.ok("/profiles/me", { method: "PATCH", body: profile(name, gender) });
  await c.ok("/preferences", { method: "PATCH", body: { minAge: 18, maxAge: 60, genders: ["woman", "man"], scope: "anywhere", includeOwnCompany: false } });
  return Object.assign(c, { id: (await c.ok("/auth/me")).id as string, email });
}
type Member = Awaited<ReturnType<typeof join>>;
let admin: Client, a: Member, b: Member, c: Member, d: Member, conv: string;

before(async () => {
  bank.listen(PORT + 1); post.listen(PORT + 2);
  sql = await mysql.createConnection({ host: dbUrl.hostname, port: Number(dbUrl.port || 3306), user: decodeURIComponent(dbUrl.username), password: decodeURIComponent(dbUrl.password) });
  await sql.query("SET time_zone = '+00:00'"); // as the app does
  await sql.query("DROP DATABASE IF EXISTS officecrush_test");
  execFileSync(process.execPath, [tsx, "scripts/migrate.ts"], { env: envv });
  await sql.query("USE officecrush_test");
  execFileSync(process.execPath, [tsx, "scripts/create-admin.ts", "root@staff.example"], { env: envv });
  server = spawn(process.execPath, [tsx, "server.ts", "--production"], { env: envv });
  server.stdout!.on("data", (x) => (out += x)); server.stderr!.on("data", (x) => (out += x));
  await until(() => { if (server.exitCode !== null) throw new Error(out); return out.includes("is running"); }, "server start");
});
after(async () => { sockets.forEach((s) => s.disconnect()); server?.kill(); bank.close(); post.close(); await sql?.query("DROP DATABASE IF EXISTS officecrush_test"); await sql?.end(); rmSync(storage, { recursive: true, force: true }); });

test("the router answers every /api address itself", async () => {
  const x = new Client();
  await x.fails("/nothing-here", 404, "not_found"); await x.fails("/photos/%E0%A4%A", 404, "not_found"); await x.fails("/photos/not-an-id", 404);
  await x.fails("/profiles/me", 401, "signed_out");
  const wrong = await x.raw("/auth/login", { method: "DELETE" }); assert.equal(wrong.status, 405); assert.equal(wrong.headers.get("allow"), "POST");
  await x.fails("/auth/login", 413, "too_big", { body: { email: "x".repeat(10_000_000), password: "x" } });
  await x.fails("/auth/login", 403, "bad_origin", { body: {}, origin: "https://evil.example" });
  const [api, page] = await Promise.all([x.raw("/auth/me"), fetch(BASE + "/login")]);
  for (const r of [api, page]) { assert.equal(r.headers.get("x-frame-options"), "DENY"); assert.equal(r.headers.get("x-content-type-options"), "nosniff"); }
  assert.match(page.headers.get("content-security-policy")!, /strict-dynamic/);
});

test("only company-domain emails get in", async () => {
  const x = new Client();
  await x.fails("/auth/register", 400, "public_domain", { body: { email: "zed@gmail.com" } });
  await x.fails("/auth/register", 400, "public_domain", { body: { email: "zed@yahoo.com.au" } });
  await x.ok("/auth/register", { body: { email: "zed@never-seen.example" } });
  await x.fails("/auth/register", 403, "bad_origin", { body: { email: "zed@acme.example" }, origin: "https://evil.example" });
});
test("admin needs two-step login, codes work once, and a blocked domain can't join", async () => {
  admin = new Client();
  await admin.fails("/admin/auth/login", 401, undefined, { body: { email: "root@staff.example", password: "wrong" } });
  const { enroll } = await admin.ok("/admin/auth/login", { body: { email: "root@staff.example", password: "test-admin-pass-77" } });
  await admin.fails("/admin/metrics", 401);
  const code = totp(enroll.secret).generate();
  await admin.ok("/admin/auth/mfa", { body: { code } });
  const again = new Client();
  await again.ok("/admin/auth/login", { body: { email: "root@staff.example", password: "test-admin-pass-77" } });
  await again.fails("/admin/auth/mfa", 400, "bad_code", { body: { code } });
  await admin.fails("/admin/domains", 400, "public_domain", { body: { domain: "gmail.com" } });
  await admin.ok("/admin/domains", { body: { domain: "@Initech.example" } });
  const x = new Client(); await x.fails("/auth/register", 403, "domain_blocked", { body: { email: "zed@initech.example" } });
  const [d0] = await admin.ok("/admin/domains"); assert.equal(d0.domain, "initech.example");
  await admin.ok(`/admin/domains/${d0.id}`, { method: "PATCH", body: { status: "approved" } }); await x.ok("/auth/register", { body: { email: "zed@initech.example" } });
});
test("codes lock after five wrong tries and under-18s are refused", async () => {
  const x = new Client(), email = "kid@acme.example";
  await x.ok("/auth/register", { body: { email } });
  const code = await codeFor(email), wrong = code === "000000" ? "000001" : "000000";
  for (let i = 0; i < 5; i++) await x.fails("/auth/verify-otp", 400, "bad_code", { body: { email, code: wrong } });
  await x.fails("/auth/verify-otp", 400, "bad_code", { body: { email, code } });
  out = ""; await x.ok("/auth/register", { body: { email } });
  const fresh = await codeFor(email);
  await x.ok("/auth/verify-otp", { body: { email, code: fresh } });
  await x.fails("/auth/verify-otp", 400, "bad_code", { body: { email, code: fresh } });
  await x.fails("/auth/complete", 400, "invalid", { body: { name: "Kid", password: "correct horse battery", dob: `${new Date().getFullYear() - 16}-01-01`, accept: true } });
});
test("members sign up, and stay unseen until reviewed", async () => {
  [a, b, c, d] = await Promise.all([join("Ann", "ann@acme.example", "woman"), join("Ben", "ben@globex.example", "man"), join("Cat", "cat@acme.example", "woman"), join("Dan", "dan@globex.example", "man")]);
  await a.fails("/discovery", 403, "in_review");
  await a.fails("/swipes", 403, "in_review", { body: { profileId: b.id, action: "like" } });
  const photo = (await b.ok("/profiles/me")).photos[0].id;
  await a.fails(`/photos/${photo}`, 404); assert.equal((await b.raw(`/photos/${photo}`)).status, 200); await new Client().fails(`/photos/${photo}`, 404);
  await a.fails(`/profiles/photos/${photo}`, 404, undefined, { method: "DELETE" });
  assert.equal((await admin.ok("/admin/moderation")).length, 4);
  for (const m of [a, b, c, d]) await admin.ok(`/admin/moderation/${m.id}`, { body: { decision: "approve" } });
  const seen = await a.raw(`/photos/${photo}`); assert.equal(seen.status, 200);
  assert.ok(!Buffer.from(await seen.arrayBuffer()).includes("secret-exif"));
  const bad = new FormData(); bad.set("photo", new File(["<svg onload=alert(1)>"], "x.jpg", { type: "image/jpeg" }));
  await a.fails("/profiles/photos", 400, "bad_image", { form: bad });
});
test("the mobile app logs in with its own headers, which browsers' cookies can't stand in for", async () => {
  const { email } = a, app = (p: string, o: { cookie?: string; body?: unknown; extra?: Record<string, string> } = {}) => fetch(`${BASE}/api/v1${p}`, { method: o.body ? "POST" : "GET", headers: { "x-oc-client": "app", ...(o.cookie ? { "x-oc-cookie": o.cookie } : {}), ...(o.body ? { "content-type": "application/json" } : {}), ...o.extra }, body: o.body ? JSON.stringify(o.body) : undefined });
  const res = await app("/auth/login", { body: { email, password: "correct horse battery" } }); assert.equal(res.status, 200);
  assert.deepEqual(res.headers.getSetCookie(), []); const cookie = res.headers.get("x-oc-set-cookie")!; assert.match(cookie, /^oc_session=[^;]+$/);
  assert.equal((await app("/auth/me", { cookie })).status, 200);
  assert.equal((await app("/auth/me", { extra: { cookie } })).status, 401, "a browser's cookie is ignored on app requests");
  assert.equal((await app("/admin/metrics", { cookie: admin.cookie })).status, 401, "staff logins don't work from the app");
  const pre = await fetch(`${BASE}/api/v1/auth/login`, { method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "POST", "access-control-request-headers": "x-oc-client" } });
  assert.equal(pre.headers.get("access-control-allow-origin"), null); assert.ok(!pre.ok);
  const connect = (query: object, auth: object, extraHeaders: Record<string, string>) => new Promise<string>((ok) => { const s = io(BASE, { transports: ["websocket"], query, auth, extraHeaders, forceNew: true, reconnection: false }); s.on("connect", () => { s.disconnect(); ok("in"); }); s.on("connect_error", (e) => { s.disconnect(); ok(e.message); }); });
  const token = decodeURIComponent(cookie.split("=")[1]), evil = "https://evil.example";
  assert.equal(await connect({ client: "app" }, { token }, { origin: "http://192.168.1.5:3100" }), "in");
  assert.equal(await connect({ client: "app" }, {}, { origin: evil, cookie }), "signed_out"); assert.notEqual(await connect({}, {}, { origin: evil, cookie }), "in");
  assert.equal((await app("/auth/logout", { cookie, body: {} })).headers.get("x-oc-set-cookie"), "oc_session="); assert.equal((await app("/auth/me", { cookie })).status, 401);
});

test("discovery skips colleagues and leaks nothing private", async () => {
  const { profiles } = await a.ok("/discovery");
  assert.deepEqual(profiles.map((p: any) => p.displayName).sort(), ["Ben", "Dan"]);
  const [newest]: any = await sql.query("SELECT id FROM users WHERE id IN (?) ORDER BY id DESC", [[b.id, d.id]]); assert.deepEqual(profiles.map((p: any) => p.id), newest.map((x: any) => x.id));
  const text = JSON.stringify(profiles); assert.ok(!text.includes("@") && !/globex/i.test(text) && !text.includes("1995"));
});
test("filters narrow one side only, widen when asked, and stay encrypted", async () => {
  const base = { minAge: 18, maxAge: 60, genders: ["woman", "man"], scope: "anywhere", includeOwnCompany: false }, set = (p: object) => a.ok("/preferences", { method: "PATCH", body: { ...base, widen: false, ...p } });
  const names = async (x = a, c = "") => { const r = await x.ok(`/discovery${c && `?cursor=${c}`}`); return { cursor: r.cursor, who: r.profiles.map((p: any) => p.displayName + (p.outside ? "*" : "")).sort().join() }; };
  await b.ok("/profiles/me", { method: "PATCH", body: { ...profile("Ben", "man"), heightCm: 183, details: { smoking: "never", diet: "vegan" } } });
  const card = (await a.ok("/discovery")).profiles.find((p: any) => p.displayName === "Ben"); assert.deepEqual(card.more.map((m: any) => m.label), ["Height", "Smoking", "Food"]);
  for (const [p, who] of [[{ minHeight: 180 }, "Ben"], [{ maxHeight: 180 }, ""], [{ details: { smoking: ["never", "social"], diet: ["vegan"] } }, "Ben"], [{ details: { diet: ["vegetarian"] } }, ""], [{ interests: ["Yoga", "Coffee"], hasBio: true, activeWeek: true, newMembers: true }, "Ben,Dan"], [{ minPhotos: 2 }, ""], [{ scope: "choose", countries: ["IN", "FR"] }, "Ben,Dan"], [{ scope: "choose", countries: ["FR"] }, ""]] as const) { await set(p); assert.deepEqual(await names(), { cursor: null, who }, JSON.stringify(p)); }
  await set({ minHeight: 200 }); assert.ok((await b.ok("/discovery")).profiles.some((p: any) => p.id === a.id), "an optional filter must not hide its owner");
  await set({ minHeight: 180, widen: true }); assert.deepEqual(await names(), { cursor: "w", who: "Ben" }); assert.deepEqual(await names(a, "w"), { cursor: null, who: "Dan*" });
  assert.equal((await a.ok("/profiles/me")).preferences.minHeight, 180);
  for (const bad of [{ scope: "choose" }, { minHeight: 190, maxHeight: 150 }, { details: { smoking: ["x"] } }, { minPhotos: 99 }]) await a.fails("/preferences", 400, undefined, { method: "PATCH", body: { ...base, ...bad } });
  const [rows] = await sql.query("SELECT about_enc FROM officecrush_test.profiles WHERE about_enc IS NOT NULL"); assert.ok((rows as any[]).length && !JSON.stringify(rows).includes("vegan"));
  await a.ok("/preferences", { method: "PATCH", body: base });
});
test("simultaneous likes make exactly one match", async () => {
  await a.fails("/swipes", 400, "self", { body: { profileId: a.id, action: "like" } });
  const like = (x: Member, y: Member) => x.ok("/swipes", { body: { profileId: y.id, action: "like" } });
  const rs = await Promise.all([like(a, b), like(b, a), like(a, b), like(b, a)]);
  assert.ok(rs.some((r) => r.matched));
  const [[n]]: any = await sql.query("SELECT (SELECT COUNT(*) FROM matches) m, (SELECT COUNT(*) FROM conversations) c, (SELECT COUNT(*) FROM swipes) s");
  assert.deepEqual([n.m, n.c, n.s].map(Number), [1, 1, 2]);
  conv = (await a.ok("/chats"))[0].id;
});
test("chat is private, retried sends don't duplicate, and MySQL holds only ciphertext", async () => {
  const body = { text: "Meet me at the espresso bar", clientKey: randomUUID() }, sb = await b.socket(), got = once(sb, "message:new");
  const first = await a.ok(`/chats/${conv}/messages`, { body });
  assert.equal((await a.ok(`/chats/${conv}/messages`, { body })).id, first.id);
  assert.equal((await got).text, body.text);
  assert.equal((await b.ok(`/chats/${conv}/messages`)).messages.length, 1);
  await b.ok(`/chats/${conv}/read`, { method: "POST" });
  assert.ok((await a.ok(`/chats/${conv}/messages`)).messages[0].readAt);
  await c.fails(`/chats/${conv}/messages`, 404); await c.fails(`/chats/${conv}/messages`, 404, undefined, { body: { ...body, clientKey: randomUUID() } }); await c.fails(`/chats/${conv}/read`, 404, undefined, { method: "POST" });
  const [tables]: any = await sql.query("SHOW TABLES"); let dump = "";
  for (const t of tables) dump += JSON.stringify((await sql.query(`SELECT * FROM \`${Object.values(t)[0]}\``))[0]);
  for (const s of ["espresso", "ann@acme", "ben@globex", "root@staff", "Hello from the test", "Tester", "Chennai", "1995-05-05", '"Ann"', "woman", "correct horse"]) assert.ok(!dump.includes(s), `plaintext in database: ${s}`);
  const [[row]]: any = await sql.query("SELECT email_enc FROM users WHERE id = ?", [a.id]); assert.match(row.email_enc, /^t\./); assert.equal((await a.raw("/account/vault")).status, 404);
});
test("chat pictures, GIFs, replies, reactions and unsend stay between the two people", async () => {
  const form = async (buf?: Buffer, type = "image/jpeg") => { const f = buf ? new FormData() : await picture(); const file = buf ? new File([new Uint8Array(buf)], "x", { type }) : f.get("photo") as File; f.delete("photo"); f.set("file", file); f.set("clientKey", randomUUID()); return f; };
  const path = `/chats/${conv}`, sb = await b.socket(), got = once(sb, "message:new"), photo = await a.ok(`${path}/media`, { form: await form() }), seen = await got;
  assert.equal(photo.type, "photo"); assert.equal(seen.mine, false); assert.equal(seen.media.w, 600);
  const url = `${path}/messages/${photo.id}/media`, res = await b.raw(url), bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(res.headers.get("content-type"), "image/webp"); assert.ok(!bytes.includes("secret-exif"));
  await c.fails(url, 404); await new Client().fails(url, 401); await c.fails(`${path}/media`, 404, undefined, { form: await form() });
  await a.fails(`${path}/media`, 400, "bad_image", { form: await form(Buffer.from("<svg onload=alert(1)>")) });
  assert.ok(!readFileSync(path_.join(storage, "photos", `${photo.id}.bin`)).includes("WEBP"));
  const frames = await Promise.all(["#ff2e88", "#000"].map((background) => sharp({ create: { width: 40, height: 40, channels: 3, background } }).png().toBuffer()));
  const gif = await a.ok(`${path}/media`, { form: await form(await sharp(frames, { join: { animated: true } }).gif().toBuffer(), "image/gif") });
  assert.equal(gif.type, "gif"); assert.deepEqual([gif.media.w, gif.media.h], [40, 40]); assert.equal((await sharp(Buffer.from(await (await b.raw(`${path}/messages/${gif.id}/media`)).arrayBuffer())).metadata()).pages, 2);
  const say = (x: Member, o: object) => x.ok(`${path}/messages`, { body: { clientKey: randomUUID(), ...o } });
  assert.equal((await say(b, { sticker: "coffee" })).media.src, "/stickers/coffee.webp"); await b.fails(`${path}/messages`, 400, "invalid", { body: { sticker: "../x", clientKey: randomUUID() } });
  const answer = await say(b, { text: "Nice one", replyTo: photo.id }); assert.deepEqual(answer.reply, { id: photo.id, mine: false, text: "Photo" });
  const sa = await a.socket(), update = once(sa, "message:update"); await b.ok(`${path}/messages/${photo.id}/reaction`, { method: "PUT", body: { emoji: "❤️" } });
  assert.deepEqual((await update).reactions, [{ emoji: "❤️", mine: false }]);
  for (const emoji of ["hello", "<b>", "❤️❤️", "7"]) await b.fails(`${path}/messages/${photo.id}/reaction`, 400, "invalid", { method: "PUT", body: { emoji } });
  await c.fails(`${path}/messages/${photo.id}/reaction`, 404, undefined, { method: "PUT", body: { emoji: "👍" } });
  await b.fails(`${path}/messages/${photo.id}`, 404, undefined, { method: "DELETE" });
  const gone = once(sb, "message:gone"); await a.ok(`${path}/messages/${photo.id}`, { method: "DELETE" }); assert.equal((await gone).id, photo.id);
  await b.fails(url, 404); assert.ok(!readdirSync(path_.join(storage, "photos")).includes(`${photo.id}.bin`));
  const { messages } = await b.ok(`${path}/messages`); assert.equal(messages.find((m: any) => m.id === answer.id).reply.text, "Message unavailable");
});
test("voice messages play for the pair only, and only real recordings are accepted", async () => {
  const wav = (seconds: number, rate = 16000) => { const n = Math.round(seconds * rate), b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(i < n / 2 ? 0 : Math.round(Math.sin(i / 5) * 12000), 44 + i * 2); return b; };
  const form = (b: Buffer) => { const f = new FormData(); f.set("file", new File([new Uint8Array(b)], "v.wav", { type: "audio/wav" })); f.set("clientKey", randomUUID()); return f; }, path = `/chats/${conv}`;
  const sb = await b.socket(), got = once(sb, "message:new"), sent = await a.ok(`${path}/media`, { form: form(wav(2)) }), seen = await got;
  assert.equal(seen.type, "voice"); assert.equal(seen.voice.seconds, 2); assert.equal(seen.voice.peaks.length, 40); assert.ok(seen.voice.peaks[5] === 0 && seen.voice.peaks[30] > 90);
  const url = `${path}/messages/${sent.id}/media`, res = await b.raw(url); assert.equal(res.headers.get("content-type"), "audio/wav"); assert.equal((await res.arrayBuffer()).byteLength, 44 + 64000);
  const part = await fetch(`${BASE}/api/v1${url}`, { headers: { cookie: b.cookie, range: "bytes=0-1" } }); assert.equal(part.status, 206); assert.equal(part.headers.get("content-range"), "bytes 0-1/64044"); assert.equal(await part.text(), "RI");
  await c.fails(url, 404);
  for (const [f, code] of [[Buffer.from("<script>alert(1)</script>".repeat(9)), "bad_voice"], [wav(2, 44100), "bad_voice"], [wav(.1), "short_voice"], [wav(125), "long_voice"]] as const) await a.fails(`${path}/media`, 400, code, { form: form(f) });
  assert.equal((await b.ok("/chats"))[0].last.text, "Voice message");
});
test("calls: signalling reaches only the two people in the match", async () => {
  const [sa, sb, sc] = await Promise.all([a.socket(), b.socket(), c.socket()]);
  assert.ok((await sc.emitWithAck("call:start", { conversationId: conv, kind: "video" })).error);
  let leaked = false; sc.onAny((e) => { if (e.startsWith("call:")) leaked = true; });
  const ring = once(sb, "call:incoming"), { callId } = await sa.emitWithAck("call:start", { conversationId: conv, kind: "video" });
  assert.equal((await ring).name, "Ann");
  assert.ok((await sc.emitWithAck("call:accept", { callId })).error);
  const accepted = once(sa, "call:accepted"); assert.ok((await sb.emitWithAck("call:accept", { callId })).ok); await accepted;
  const sig = once(sb, "call:signal"); sa.emit("call:signal", { callId, signal: { sdp: { type: "offer", sdp: "x" } } }); assert.equal((await sig).signal.sdp.type, "offer");
  sc.emit("call:end", { callId }); sc.emit("call:signal", { callId, signal: { x: 1 } });
  const ended = once(sb, "call:ended"); sa.emit("call:end", { callId }); await ended;
  await until(async () => ((await sql.query("SELECT status FROM calls")) as any)[0][0].status === "completed", "call saved");
  const r2 = once(sb, "call:incoming"); const second = await sa.emitWithAck("call:start", { conversationId: conv, kind: "audio" }); await r2;
  const end2 = once(sa, "call:ended"); sb.emit("call:end", { callId: second.callId }); assert.equal((await end2).reason, "declined");
  assert.equal(leaked, false);
  await assert.rejects(new Client().socket());
});
test("staff see ciphertext until they give a reason, and it is logged", async () => {
  assert.ok(!JSON.stringify(await admin.ok("/admin/users")).includes("ann@"));
  await admin.fails(`/admin/users/${a.id}/reveal`, 400, "invalid", { body: { reason: "" } });
  assert.equal((await admin.ok(`/admin/users/${a.id}/reveal`, { body: { reason: "Support ticket 12" } })).email, a.email);
  assert.ok((await admin.ok("/admin/audit-logs")).some((l: any) => l.action === "user.reveal" && l.details === "Support ticket 12"));
  await a.fails("/admin/users", 401);
});
test("report with block closes the chat, hides both people, and suspension logs out", async () => {
  await a.ok("/reports", { body: { profileId: b.id, reason: "scam", conversationId: conv, includeMessages: true, alsoBlock: true } });
  await a.fails(`/chats/${conv}/messages`, 404); await b.fails(`/chats/${conv}/messages`, 404, undefined, { body: { text: "hi", clientKey: randomUUID() } });
  await b.fails("/swipes", 404, undefined, { body: { profileId: a.id, action: "like" } });
  assert.ok(!(await b.ok("/discovery")).profiles.some((p: any) => p.id === a.id));
  const [r] = await admin.ok("/admin/reports"); assert.equal(r.evidence[0].text, "Meet me at the espresso bar");
  const pic = r.evidence.find((e: any) => e.photo).photo; assert.equal((await admin.raw(`/admin/reports/${r.id}/media/${pic}`)).status, 200); const vo = r.evidence.find((e: any) => e.voice).photo; assert.equal((await admin.raw(`/admin/reports/${r.id}/media/${vo}`)).headers.get("content-type"), "audio/wav"); await admin.fails(`/admin/reports/${r.id}/media/${a.id}`, 404); await a.fails(`/admin/reports/${r.id}/media/${pic}`, 401);
  await admin.ok(`/admin/reports/${r.id}`, { method: "PATCH", body: { status: "resolved", resolution: "Confirmed scam", suspend: true } });
  await b.fails("/auth/me", 401); await new Client().fails("/auth/login", 403, "suspended", { body: { email: b.email, password: "correct horse battery" } });
});
test("free members get a set number of likes and passes, then wait; staff control it", async () => {
  const setFree = (limit: number) => admin.ok("/admin/plans", { method: "PATCH", body: { id: "free", name: "Free", price: 0, days: 0, limit: limit, hours: 12, onSale: true } });
  // Stand-in members to swipe on: copies of Dan's account row are enough, since swiping only needs live profiles.
  const people: string[] = [];
  for (let i = 0; i < 6; i++) { const id = randomUUID(); people.push(id); await sql.query("INSERT INTO users (id, email_enc, email_bidx, password_hash, company_domain_id, email_verified_at) SELECT ?, email_enc, ?, password_hash, company_domain_id, NOW(3) FROM users WHERE id = ?", [id, randomBytes(32).toString("hex"), d.id]); await sql.query("INSERT INTO profiles (user_id, display_name_enc, date_of_birth_enc, birth_year_bidx, moderation_status) SELECT ?, display_name_enc, date_of_birth_enc, birth_year_bidx, 'approved' FROM profiles WHERE user_id = ?", [id, d.id]); }
  const go = (i: number, action = "pass") => ({ body: { profileId: people[i], action } }), stored = async () => (await sql.query("SELECT plan, swipe_count n, TIMESTAMPDIFF(MINUTE, NOW(), DATE_ADD(swipe_batch_at, INTERVAL 12 HOUR)) mins FROM users WHERE id = ?", [c.id]) as any)[0][0];
  assert.deepEqual(await c.ok("/swipes"), { limit: 20, hours: 12, left: 20, resetsAt: null });
  await setFree(3);
  assert.equal((await c.ok("/swipes", go(0))).quota.left, 2); assert.equal((await c.ok("/swipes", go(0))).quota, undefined, "the same person counts once");
  await sql.query("UPDATE users SET swipe_batch_at = DATE_SUB(NOW(3), INTERVAL 5 HOUR) WHERE id = ?", [c.id]);
  const rush = await Promise.all([1, 2, 3, 4].map((i) => c.raw("/swipes", go(i, i % 2 ? "like" : "pass")))); assert.deepEqual(rush.map((r) => r.status).sort(), [200, 200, 429, 429], "a burst can't go over");
  const s = await stored(); assert.equal(s.n, 3); assert.ok(s.mins >= 718, "using the last one starts the full wait");
  await c.fails("/swipes", 429, "swipe_limit", go(5)); assert.deepEqual((await c.ok("/discovery")).profiles, []);
  await sql.query("UPDATE users SET swipe_batch_at = DATE_SUB(NOW(3), INTERVAL 721 MINUTE) WHERE id = ?", [c.id]);
  assert.equal((await c.ok("/swipes")).left, 3); assert.equal((await c.ok("/swipes", go(5))).quota.left, 2);
  const plan = (who: Client, plan: string, reason: string) => who.raw(`/admin/users/${c.id}/plan`, { method: "PATCH", body: { plan, reason } }).then((r) => r.status);
  assert.equal(await plan(admin, "pro", ""), 400); assert.equal(await plan(admin, "gold", "Support ticket 14"), 400); assert.equal(await plan(c, "pro", "please please"), 401);
  assert.equal(await plan(admin, "pro", "Support ticket 14"), 200); assert.equal(await c.ok("/swipes"), null);
  assert.equal(await plan(admin, "free", "Trial over"), 200); assert.equal((await c.ok("/swipes")).left, 3);
  await setFree(0); assert.equal(await c.ok("/swipes"), null);
  for (const bad of [{ limit: -1 }, { hours: 0 }, { limit: 2.5 }, { id: "gold" }, { id: "basic", price: 0 }]) await admin.fails("/admin/plans", 400, "invalid", { method: "PATCH", body: { id: "free", name: "Free", price: 0, days: 0, limit: 20, hours: 12, onSale: true, ...bad } });
  await setFree(20); assert.ok((await admin.ok("/admin/audit-logs")).some((l: any) => l.action === "user.plan_pro"));
  await sql.query("DELETE FROM users WHERE id IN (?)", [people]);
});
test("paying changes the plan once, and only when Razorpay says so", async () => {
  const buy = (plan: string) => c.ok("/billing/checkout", { body: { plan, amount: 1, price: 1 } }), ref = (url: string) => url.split("/").pop()!;
  const hook = (id: string, secret = "hook-secret") => { const raw = JSON.stringify({ event: "payment_link.paid", payload: { payment_link: { entity: { id, status: "paid" } } } }); return fetch(`${BASE}/api/v1/billing/webhook`, { method: "POST", body: raw, headers: { "x-razorpay-signature": createHmac("sha256", secret).update(raw).digest("hex") } }).then((r) => r.status); };
  const now = async (x = c) => (await x.ok("/billing")).current, daysLeft = (iso: string) => Math.round((+new Date(iso) - Date.now()) / 86_400_000);
  assert.equal((await c.ok("/billing")).mode, "test"); await admin.ok("/admin/payments/razorpay", { method: "PUT", body: { on: true, keyId: "rzp_live_x", keySecret: "shh", webhookSecret: "hook-secret" } });
  const one = ref((await buy("basic")).url); assert.equal(sent[0].amount, 19900, "the price is ours, not the browser's"); assert.ok(!/cat|acme/i.test(JSON.stringify(sent[0])), "nothing personal is sent");
  assert.equal(await hook(one, "wrong"), 400); assert.equal(await hook(one), 200); assert.equal((await now()).id, "free", "a webhook alone proves nothing");
  payAt(one); links.get(one).amount_paid = 100; assert.equal((await now()).id, "free", "underpaid"); payAt(one);
  await Promise.all([hook(one), hook(one), now(), now()]); let h = await now(); assert.equal(h.id, "basic"); assert.equal(daysLeft(h.until), 30, "one payment counts once"); assert.equal((await c.ok("/swipes")).limit, 50);
  const two = ref((await buy("basic")).url); payAt(two); assert.equal(daysLeft((await now()).until), 60, "found without a webhook");
  const three = ref((await buy("pro")).url); payAt(three); h = await now(); assert.equal(h.id, "pro"); assert.equal(daysLeft(h.until), 45); assert.equal(await c.ok("/swipes"), null);
  await c.fails("/billing/checkout", 409, "lower_plan", { body: { plan: "basic" } }); await c.fails("/billing/checkout", 400, "invalid", { body: { plan: "free" } });
  const late = ref((await buy("pro")).url); links.get(late).status = "expired"; const list = (await c.ok("/billing")).payments; assert.equal(list[0].status, "expired"); await c.fails("/billing/test", 404, undefined, { body: { paymentId: list[0].id } });
  assert.equal((await a.ok("/billing")).payments.length, 0);
  await sql.query("UPDATE users SET plan_until = DATE_SUB(NOW(3), INTERVAL 1 SECOND) WHERE id = ?", [c.id]); assert.deepEqual(await now(), { id: "free", until: null }); assert.equal((await c.ok("/swipes")).limit, 20);
  const pay = await admin.ok("/admin/payments"); assert.equal(pay.received, 19900 * 2 + 79900); assert.equal(pay.rows.find((r: any) => r.ref === "pay_plink_1").member, "Cat"); await c.fails("/admin/payments", 401);
});
test("staff connect Razorpay in the console, and its secrets never come back", async () => {
  const at = "/admin/payments/razorpay", put = (body: object) => ({ method: "PUT", body: { on: true, keyId: "rzp_test_new", keySecret: "sh2", webhookSecret: "", ...body } }), hook = (secret: string) => fetch(`${BASE}/api/v1/billing/webhook`, { method: "POST", body: "{}", headers: { "x-razorpay-signature": createHmac("sha256", secret).update("{}").digest("hex") } }).then((r) => r.status);
  assert.equal((await admin.ok(at)).keyId, "rzp_live_x"); await c.fails(at, 401); await c.fails(at, 401, undefined, put({}));
  await admin.fails(at, 400, "bad_keys", put({ keySecret: "typo" })); await admin.fails(at, 400, "invalid", put({ keySecret: "" })); await admin.fails(at, 400, "invalid", put({ keyId: "abc" })); assert.equal((await admin.ok(at)).keyId, "rzp_live_x", "bad keys change nothing");
  await admin.ok(at, put({ webhookSecret: "console-hook" })); const s = await admin.ok(at); assert.deepEqual([s.mode, s.saved, s.keyId, s.hasSecret, s.hasWebhook], ["razorpay", true, "rzp_test_new", true, true]); assert.ok(!/sh2|console-hook/.test(JSON.stringify(s)));
  const [rows] = await sql.query("SELECT * FROM settings"); assert.ok(!/sh2|console-hook|rzp_test/.test(JSON.stringify(rows))); assert.ok(!/sh2|console-hook/.test(JSON.stringify(await admin.ok("/admin/audit-logs"))));
  assert.equal(await hook("console-hook"), 200); assert.equal(await hook("hook-secret"), 400, "the old secret stops working");
  const before = (await admin.ok("/admin/payments")).received, { url } = await c.ok("/billing/checkout", { body: { plan: "basic" } });
  await admin.ok(at, put({ on: false, keySecret: "" })); assert.equal((await c.ok("/billing")).mode, "test"); payAt(url.split("/").pop()!); assert.equal((await c.ok("/billing")).current.id, "basic", "a payment under way still counts"); assert.equal((await admin.ok("/admin/payments")).received, before, "test money isn't income");
  await admin.ok(at, { method: "DELETE" }); assert.equal((await admin.ok(at)).saved, false);
});
test("staff connect an email server in the console, codes go through it, and its password never comes back", async () => {
  const at = "/admin/email", put = (body: object = {}) => ({ method: "PUT", body: { host: "localhost", port: PORT + 2, user: "robot", pass: "mail-pw", fromName: "OfficeCrush", fromEmail: "hello@office.example", ...body } }), join = (n: string) => new Client().raw("/auth/register", { body: { email: `${n}@mailcheck.example` } }).then(async (r) => [r.status, (await r.json() as any).error?.code]);
  await admin.fails(at, 400, "mail_check", put({ pass: "typo" })); await admin.fails(at, 400, "mail_check", put({ port: 1 })); await admin.fails(at, 400, "invalid", put({ host: "a b" })); await admin.fails(at, 400, "invalid", put({ fromName: "x\r\nBcc: a@b.co" })); await admin.fails(at, 400, "invalid", put({ pass: "" })); await admin.fails("/admin/email/test", 400, "mail_check", { body: { to: "x@y.example" } }); assert.equal((await admin.ok(at)).saved, false, "bad settings change nothing");
  await admin.ok(at, put()); const s = await admin.ok(at); assert.deepEqual([s.saved, s.host, s.hasPass], [true, "localhost", true]);
  await admin.fails(at, 400, "invalid", put({ host: "127.0.0.1", pass: "" })); await admin.ok(at, put({ pass: "", fromName: "Office Crush" }));
  await admin.ok("/admin/email/test", { body: { to: "boss@staff.example" } }); assert.match(inbox.at(-1)!, /To: boss@staff\.example/); assert.match(inbox.at(-1)!, /From: .?Office Crush.? <hello@office\.example>/);
  out = ""; assert.deepEqual(await join("pia"), [200, undefined]); assert.match(inbox.at(-1)!, /Your code is \d{6}/); assert.ok(!out.includes("Your code is"), "codes no longer reach the terminal");
  const [rows] = await sql.query("SELECT * FROM settings"); assert.ok(!/mail-pw|robot|hello@office/.test(JSON.stringify([rows]))); assert.ok(!/mail-pw/.test(JSON.stringify([s, await admin.ok("/admin/audit-logs")]) + out));
  await c.fails(at, 401); await c.fails("/admin/email/test", 401, undefined, { body: { to: "x@y.example" } });
  post.close(); mailOpen.forEach((x) => x.destroy()); assert.deepEqual(await join("quin"), [502, "mail_failed"]);
  await admin.ok(at, { method: "DELETE" }); assert.equal((await admin.ok(at)).saved, false);
});
test("password reset signs out old sessions; deletion removes rows and files", async () => {
  out = ""; const x = new Client(); await x.ok("/auth/forgot-password", { body: { email: c.email } }); await x.ok("/auth/forgot-password", { body: { email: "nobody@acme.example" } });
  await x.ok("/auth/reset-password", { body: { email: c.email, code: await codeFor(c.email), password: "another long phrase" } }); await c.fails("/auth/me", 401);
  const files = readdirSync(path.join(storage, "photos")).length;
  await d.fails("/account/delete", 400, "bad_password", { body: { password: "nope" } }); await d.ok("/account/delete", { body: { password: "correct horse battery" } });
  const [[n]]: any = await sql.query("SELECT COUNT(*) n FROM users WHERE id = ?", [d.id]); assert.equal(Number(n.n), 0); assert.equal(readdirSync(path.join(storage, "photos")).length, files - 1);
});
test("pages send a strict content policy and signed-out visitors are redirected", async () => {
  const r = await fetch(BASE), csp = r.headers.get("content-security-policy")!; assert.match(csp, /script-src 'self' 'nonce-/); assert.ok(!csp.includes("unsafe-eval"));
  const nonce = csp.match(/nonce-([^']+)/)![1]; assert.ok((await r.text()).includes(`nonce="${nonce}"`));
  assert.equal((await fetch(`${BASE}/app/discover`, { redirect: "manual" })).status, 307);
});
