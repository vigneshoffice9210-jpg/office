import type { Server } from "socket.io";

/** server.ts creates Socket.IO and the call manager; API routes reach them through globalThis (same process). */
export interface Realtime {
  io: Server;
  online: (userId: string) => boolean;
  endCalls: (conversationId: string) => void;
}
const g = globalThis as unknown as { __ocRealtime?: Realtime };
export const setRealtime = (r: Realtime) => { g.__ocRealtime = r; };
export const realtime = () => g.__ocRealtime;

export const emitTo = (userId: string, event: string, data: unknown) => { g.__ocRealtime?.io.to(`user:${userId}`).emit(event, data); };
export const isOnline = (userId: string) => g.__ocRealtime?.online(userId) ?? false;
export const dropUser = (userId: string) => { g.__ocRealtime?.io.in(`user:${userId}`).disconnectSockets(true); };
export const dropSession = (sessionId: string) => { g.__ocRealtime?.io.in(`session:${sessionId}`).disconnectSockets(true); };
export const closeConversation = (conversationId: string, users: string[]) => {
  g.__ocRealtime?.endCalls(conversationId);
  g.__ocRealtime?.io.in(`conv:${conversationId}`).socketsLeave(`conv:${conversationId}`);
  for (const u of users) emitTo(u, "match:closed", { conversationId });
};
