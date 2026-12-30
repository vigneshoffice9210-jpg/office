import type { IncomingMessage, Server as HttpServer } from "node:http";
import { parse } from "node:querystring";
import { Server, type Socket } from "socket.io";
import { addMessage } from "./chat";
import { isId, newId } from "./crypto";
import { db } from "./db";
import { env } from "./env";
import { membership } from "./matching";
import { notify } from "./notify";
import { getProfile, photosOf } from "./profiles";
import { hit } from "./ratelimit";
import { setRealtime } from "./realtime";
import { getUser } from "./session";

const RING_MS = 35_000;
type Status = "completed" | "missed" | "declined" | "cancelled";
interface Call {
  id: string; conversationId: string; kind: "audio" | "video"; callerId: string; calleeId: string;
  callerSocket: string; calleeSocket: string | null; answeredAt: number | null; timer: NodeJS.Timeout;
}
type Ack = (r: any) => void;
/** The mobile app sends its login in the handshake. Its cookies are never read, so no other website can use them. */
const isApp = (req: IncomingMessage) => new URLSearchParams(req.url?.split("?")[1]).get("client") === "app";

/**
 * Socket.IO carries live delivery, typing, presence and call signalling. Identity comes from the session cookie,
 * and every event re-checks the match. Call media flows directly between browsers over WebRTC (DTLS-SRTP), not here.
 */
export function attachRealtime(http: HttpServer) {
  const origin = new URL(env.appUrl).origin;
  const io = new Server(http, { path: "/socket.io", maxHttpBufferSize: 200_000, serveClient: false, allowRequest: (req, cb) => cb(null, isApp(req) || req.headers.origin === origin || (!req.headers.origin && req.headers["sec-fetch-site"] === "same-origin")) });
  const calls = new Map<string, Call>();
  const sockets = new Map<string, Set<string>>();
  const callOf = (userId: string) => [...calls.values()].find((c) => c.callerId === userId || c.calleeId === userId);
  const online = (id: string) => (sockets.get(id)?.size ?? 0) > 0;

  async function finish(call: Call, status: Status, reason: string) {
    if (!calls.delete(call.id)) return;
    clearTimeout(call.timer);
    const payload = { callId: call.id, reason };
    if (call.answeredAt) { io.to(call.callerSocket).emit("call:ended", payload); if (call.calleeSocket) io.to(call.calleeSocket).emit("call:ended", payload); }
    else { io.to(call.callerSocket).emit("call:ended", payload); io.to(`user:${call.calleeId}`).emit("call:ended", payload); }
    const seconds = call.answeredAt ? Math.round((Date.now() - call.answeredAt) / 1000) : 0;
    try {
      await db.run("UPDATE calls SET status = ?, ended_at = NOW(3) WHERE id = ?", [status, call.id]);
      await addMessage(call.conversationId, call.callerId, call.calleeId, "call", JSON.stringify({ kind: call.kind, status, seconds }), call.id);
      if (status === "missed" || status === "cancelled") await notify(call.calleeId, "missed_call", { name: (await getProfile(call.callerId)).displayName, conversationId: call.conversationId });
    } catch (e: any) { if (!["ER_NO_REFERENCED_ROW_2"].includes(e?.code) && e?.status !== 404) console.error("[call]", e?.code ?? e?.message); }
  }

  setRealtime({ io, online, endCalls: (cid) => { for (const c of calls.values()) if (c.conversationId === cid) void finish(c, c.answeredAt ? "completed" : "cancelled", "closed"); } });

  io.use(async (socket, nextFn) => {
    const token = isApp(socket.request) ? socket.handshake.auth.token : parse(socket.request.headers.cookie ?? "", "; ").oc_session;
    const user = await getUser(typeof token === "string" ? token : undefined).catch(() => null);
    if (!user) return nextFn(new Error("signed_out"));
    socket.data.userId = user.id;
    socket.data.sessionId = user.sessionId;
    socket.data.token = token;
    nextFn();
  });

  io.on("connection", (socket: Socket) => {
    const userId: string = socket.data.userId;
    socket.join([`user:${userId}`, `session:${socket.data.sessionId}`]);
    sockets.set(userId, (sockets.get(userId) ?? new Set()).add(socket.id));

    /** Validates the session again, applies a rate limit and turns thrown errors into a plain refusal. */
    const on = (event: string, max: number, fn: (data: any, ack: Ack) => Promise<void>) =>
      socket.on(event, async (data: unknown, ack?: unknown) => {
        const reply: Ack = typeof ack === "function" ? (ack as Ack) : () => {};
        try {
          if (!data || typeof data !== "object" || !hit(`ws:${event}:${userId}`, max, 60)) return reply({ error: "Too many requests. Wait a moment." });
          await fn(data, reply);
        } catch (e: any) { reply({ error: e?.status ? e.message : "That didn't work. Try again." }); }
      });
    const mine = (callId: unknown) => {
      const c = typeof callId === "string" ? calls.get(callId) : undefined;
      return c && (c.callerId === userId || c.calleeId === userId) ? c : undefined;
    };

    on("chat:join", 120, async ({ conversationId }, ack) => {
      if (!isId(conversationId)) return;
      const m = await membership(conversationId, userId);
      const first = !socket.rooms.has(`conv:${conversationId}`);
      socket.join(`conv:${conversationId}`);
      if (first) socket.to(`conv:${conversationId}`).emit("presence:update", { conversationId, online: true });
      ack({ online: online(m.otherId) });
    });
    // Room membership was authorised on join and is revoked by the server on unmatch or block.
    on("typing", 120, async ({ conversationId, typing }) => {
      if (socket.rooms.has(`conv:${conversationId}`)) socket.to(`conv:${conversationId}`).emit("typing:update", { conversationId, typing: !!typing });
    });

    on("call:start", 12, async ({ conversationId, kind }, ack) => {
      if (!isId(conversationId) || (kind !== "audio" && kind !== "video")) return ack({ error: "That call can't be placed." });
      if (!(await getUser(socket.data.token))) return ack({ error: "Log in to continue." });
      const { otherId } = await membership(conversationId, userId);
      const [me, photos] = await Promise.all([getProfile(userId), photosOf([userId])]);
      // No awaits between these checks and calls.set, so two calls can't claim the same person.
      if (callOf(userId)) return ack({ error: "You're already on a call." });
      if (callOf(otherId)) return ack({ error: "They're on another call. Try again soon." });
      const call: Call = { id: newId(), conversationId, kind, callerId: userId, calleeId: otherId, callerSocket: socket.id, calleeSocket: null, answeredAt: null, timer: setTimeout(() => {}, 0) };
      calls.set(call.id, call);
      await db.run("INSERT INTO calls (id, conversation_id, caller_id, kind) VALUES (?,?,?,?)", [call.id, conversationId, userId, kind]).catch((e) => { calls.delete(call.id); throw e; });
      if (!calls.has(call.id)) return ack({ error: "That call was cancelled." });
      ack({ callId: call.id });
      if (!online(otherId)) { call.timer = setTimeout(() => void finish(call, "missed", "offline"), 1500); return; }
      io.to(`user:${otherId}`).emit("call:incoming", { callId: call.id, conversationId, kind, name: me.displayName, photo: photos.get(userId)?.[0] ?? null });
      call.timer = setTimeout(() => void finish(call, "missed", "no_answer"), RING_MS);
    });
    on("call:accept", 30, async ({ callId }, ack) => {
      const c = mine(callId);
      if (!c || c.calleeId !== userId || c.calleeSocket) return ack({ error: "That call has ended." });
      c.calleeSocket = socket.id;
      c.answeredAt = Date.now();
      clearTimeout(c.timer);
      try { await membership(c.conversationId, userId); } catch (e) { await finish(c, "cancelled", "closed"); throw e; }
      await db.run("UPDATE calls SET status = 'active', answered_at = NOW(3) WHERE id = ?", [c.id]);
      ack({ ok: true });
      io.to(c.callerSocket).emit("call:accepted", { callId: c.id });
      socket.to(`user:${userId}`).emit("call:handled", { callId: c.id });
    });
    on("call:end", 60, async ({ callId }) => {
      const c = mine(callId);
      if (!c) return;
      if (c.answeredAt) { if (socket.id === c.callerSocket || socket.id === c.calleeSocket) await finish(c, "completed", "hung_up"); }
      else await finish(c, userId === c.callerId ? "cancelled" : "declined", userId === c.callerId ? "cancelled" : "declined");
    });
    on("call:signal", 600, async ({ callId, signal }) => {
      const c = mine(callId);
      if (!c?.calleeSocket || !signal || typeof signal !== "object") return;
      const to = socket.id === c.callerSocket ? c.calleeSocket : socket.id === c.calleeSocket ? c.callerSocket : null;
      if (to) io.to(to).emit("call:signal", { callId: c.id, signal });
    });

    socket.on("disconnecting", () => { for (const r of socket.rooms) if (r.startsWith("conv:")) socket.data.rooms = [...(socket.data.rooms ?? []), r]; });
    socket.on("disconnect", () => {
      const set = sockets.get(userId);
      set?.delete(socket.id);
      if (!set?.size) {
        sockets.delete(userId);
        for (const r of socket.data.rooms ?? []) io.to(r).emit("presence:update", { conversationId: r.slice(5), online: false });
      }
      for (const c of calls.values()) if (c.callerSocket === socket.id || c.calleeSocket === socket.id) void finish(c, c.answeredAt ? "completed" : "cancelled", "disconnected");
    });
  });
  return io;
}
