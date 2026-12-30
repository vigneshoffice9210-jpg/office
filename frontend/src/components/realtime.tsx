"use client";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ChatMessage } from "@shared/types";
import { useToast } from "./providers";

const Ctx = createContext<Socket | null>(null);
export const useSocket = () => useContext(Ctx);
export function useEvent<T = any>(event: string, fn: (d: T) => void) {
  const s = useSocket();
  useEffect(() => { if (!s) return; s.on(event, fn); return () => { s.off(event, fn); }; }, [s, event, fn]);
}
export interface History { pages: { messages: ChatMessage[]; cursor: string | null }[]; pageParams: unknown[] }

export function RealtimeProvider({ children, onMatch }: { children: React.ReactNode; onMatch: (m: { conversationId: string; name: string; photo: string | null }) => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [socket, setSocket] = useState<Socket | null>(null);
  useEffect(() => {
    const s = io({ path: "/socket.io", transports: ["websocket"] });
    const stale = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    let first = true;
    s.on("connect", () => { if (!first) stale("chats", "messages", "likes", "me"); first = false; });
    s.on("message:new", (m: ChatMessage) => {
      qc.setQueryData<History>(["messages", m.conversationId], (h) => {
        if (!h || h.pages.some((p) => p.messages.some((x) => x.id === m.id))) return h;
        return { ...h, pages: [{ ...h.pages[0], messages: [...h.pages[0].messages, m] }, ...h.pages.slice(1)] };
      });
      stale("chats");
      window.dispatchEvent(new CustomEvent("oc:message", { detail: m }));
    });
    const edit = (id: string, fn: (list: ChatMessage[]) => ChatMessage[]) => qc.setQueryData<History>(["messages", id], (h) => h && { ...h, pages: h.pages.map((p) => ({ ...p, messages: fn(p.messages) })) });
    s.on("message:update", (m: ChatMessage) => edit(m.conversationId, (l) => l.map((x) => (x.id === m.id ? { ...m, readAt: x.readAt ?? m.readAt } : x))));
    s.on("message:gone", ({ conversationId, id }) => { edit(conversationId, (l) => l.filter((x) => x.id !== id).map((x) => (x.reply?.id === id ? { ...x, reply: { id: "", mine: false, text: "Message unavailable" } } : x))); stale("chats"); });
    s.on("message:read", ({ conversationId, at }) => qc.setQueryData<History>(["messages", conversationId], (h) => h && { ...h, pages: h.pages.map((p) => ({ ...p, messages: p.messages.map((m) => (m.mine && !m.readAt ? { ...m, readAt: at } : m)) })) }));
    s.on("match:new", (m) => { stale("chats", "likes"); onMatch(m); });
    s.on("match:closed", () => stale("chats", "chat"));
    s.on("like:new", () => { stale("likes"); toast("Someone new likes you"); });
    s.on("notification:new", () => stale("notifications", "me"));
    setSocket(s);
    return () => { s.disconnect(); };
  }, [qc, toast, onMatch]);
  return <Ctx.Provider value={socket}>{children}</Ctx.Provider>;
}
