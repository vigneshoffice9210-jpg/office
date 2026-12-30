import { useQuery, type QueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import type { Billing } from "@shared/plans";
import type { Quota } from "@shared/quota";
import type { ChatMessage, ChatSummary, Me, ProfileCard } from "@shared/types";
import { api, BASE } from "./api";
import { forget } from "./session";

export const useMe = () => useQuery<Me>({ queryKey: ["me"], queryFn: () => api("/auth/me") });
export const useChats = (enabled = true) => useQuery<ChatSummary[]>({ queryKey: ["chats"], queryFn: () => api("/chats"), enabled });
export const useLikes = (enabled: boolean) => useQuery<ProfileCard[]>({ queryKey: ["likes"], queryFn: () => api("/likes/received"), enabled });
export const useBilling = (watch = "") => useQuery<Billing>({ queryKey: ["billing"], queryFn: () => api("/billing"), refetchInterval: (q) => (watch && q.state.data?.payments.some((p) => p.id === watch && p.status === "created") ? 6000 : false) });
export interface History { pages: { messages: ChatMessage[]; cursor: string | null }[]; pageParams: unknown[] }
/** Fast swipes can be answered out of order, so an older count never replaces a newer one. */
export const keepQuota = (qc: QueryClient, q?: Quota | null) => { if (q !== undefined) qc.setQueryData<Quota | null>(["quota"], (old) => (old && q?.resetsAt && old.resetsAt && (q.resetsAt < old.resetsAt || (q.resetsAt === old.resetsAt && q.left > old.left)) ? old : q)); };

export interface MatchInfo { conversationId: string; name: string; photo: string | null }
let onMatch: (m: MatchInfo) => void = () => {};
export const showMatch = (m: MatchInfo) => onMatch(m);
export const listenForMatch = (f: typeof onMatch) => { onMatch = f; return () => { onMatch = () => {}; }; };

/** Pages of text (safety, privacy, terms) live on the website, so there is one copy to keep up to date. */
export const openSite = (path: string) => openBrowserAsync(BASE + path, { toolbarColor: "#ffffff", controlsColor: "#c2004e" });
/** Forgets the login and everything loaded with it. */
export async function leave(qc: QueryClient, to: "/" | "/login" = "/") { await forget(); if (router.canDismiss()) router.dismissAll(); router.replace(to); qc.clear(); }
