import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { io, type Socket } from "socket.io-client";
import type { ChatMessage } from "@shared/types";
import { BASE } from "@/lib/api";
import { showMatch, type History } from "@/lib/data";
import { sessionToken } from "@/lib/session";
import { toast } from "./ui";

const Ctx = createContext<Socket | null>(null);
export const useSocket = () => useContext(Ctx);
export function useEvent<D = any>(event: string, fn: (d: D) => void) {
  const s = useSocket();
  useEffect(() => { if (!s) return; s.on(event, fn as any); return () => { s.off(event, fn as any); }; }, [s, event, fn]);
}
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient(), [socket, setSocket] = useState<Socket | null>(null);
  useEffect(() => {
    const s = io(BASE, { path: "/socket.io", transports: ["websocket"], query: { client: "app" }, auth: (send) => send({ token: sessionToken() }) });
    const stale = (...keys: string[]) => keys.forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
    let first = true;
    s.on("connect", () => { if (!first) stale("chats", "messages", "likes", "me", "notifications"); first = false; });
    // Asking who we are settles it: a login that has ended answers 401, which leads to the login screen.
    s.on("connect_error", (e) => { if (e.message === "signed_out") stale("me"); });
    s.on("disconnect", (why) => { if (why === "io server disconnect") stale("me"); });
    const edit = (id: string, fn: (l: ChatMessage[]) => ChatMessage[]) => qc.setQueryData<History>(["messages", id], (h) => h && { ...h, pages: h.pages.map((p) => ({ ...p, messages: fn(p.messages) })) });
    s.on("message:new", (m: ChatMessage) => { qc.setQueryData<History>(["messages", m.conversationId], (h) => !h || h.pages.some((p) => p.messages.some((x) => x.id === m.id)) ? h : { ...h, pages: [{ ...h.pages[0], messages: [...h.pages[0].messages, m] }, ...h.pages.slice(1)] }); stale("chats"); });
    s.on("message:update", (m: ChatMessage) => edit(m.conversationId, (l) => l.map((x) => (x.id === m.id ? { ...m, readAt: x.readAt ?? m.readAt } : x))));
    s.on("message:gone", ({ conversationId, id }) => { edit(conversationId, (l) => l.filter((x) => x.id !== id).map((x) => (x.reply?.id === id ? { ...x, reply: { id: "", mine: false, text: "Message unavailable" } } : x))); stale("chats"); });
    s.on("message:read", ({ conversationId, at }) => edit(conversationId, (l) => l.map((m) => (m.mine && !m.readAt ? { ...m, readAt: at } : m))));
    s.on("match:new", (m) => { stale("chats", "likes"); showMatch(m); });
    s.on("match:closed", () => stale("chats", "chat"));
    s.on("like:new", () => { stale("likes"); toast("Someone new likes you"); });
    s.on("notification:new", () => stale("notifications", "me"));
    // Phones cut connections of apps in the background. Reconnect at once on return instead of waiting for a timer.
    const app = AppState.addEventListener("change", (state) => { if (state === "active" && !s.connected) s.disconnect().connect(); });
    setSocket(s);
    return () => { app.remove(); s.disconnect(); };
  }, [qc]);
  return <Ctx.Provider value={socket}>{children}</Ctx.Provider>;
}
