"use client";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Heart, MessageCircle, Settings, SquareUser } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Quota } from "@shared/quota";
import type { ChatSummary, Me, ProfileCard } from "@shared/types";
import { api, whenOf } from "./api";
import { CallProvider } from "./calls";
import { HeartScene } from "./heart-scene";
import { Mark, Loading } from "./mark";
import { RealtimeProvider } from "./realtime";
import { Avatar, Failed, Modal } from "./ui";

export const useMe = () => useQuery<Me>({ queryKey: ["me"], queryFn: () => api("/auth/me") });
/** Fast swipes can be answered out of order, so an older count never replaces a newer one. */
export const keepQuota = (qc: QueryClient, q?: Quota | null) => { if (q !== undefined) qc.setQueryData<Quota | null>(["quota"], (old) => (old && q?.resetsAt && old.resetsAt && (q.resetsAt < old.resetsAt || (q.resetsAt === old.resetsAt && q.left > old.left)) ? old : q)); };
export const useChats = () => useQuery<ChatSummary[]>({ queryKey: ["chats"], queryFn: () => api("/chats") });
interface MatchInfo { conversationId: string; name: string; photo: string | null }
export const showMatch = (m: MatchInfo) => window.dispatchEvent(new CustomEvent("oc:match", { detail: m }));

/** The match moment: both passes swing in, and the 3D heart closes between them. */
function MatchOverlay({ match, me, onClose }: { match: MatchInfo; me: Me; onClose: () => void }) {
  const router = useRouter();
  const spring = { type: "spring", duration: .9, bounce: .35 } as const;
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={`You matched with ${match.name}`} initial={{ clipPath: "circle(0% at 50% 50%)" }} animate={{ clipPath: "circle(100% at 50% 50%)" }} exit={{ opacity: 0 }} transition={{ duration: .5, ease: [.2, .8, .2, 1] }} className="on-pink fixed inset-0 z-[70] grid place-content-center justify-items-center gap-8 overflow-hidden bg-[radial-gradient(circle_at_50%_38%,#ff8abb,#ff2e88_60%)] p-6 text-center">
      <div className="relative flex items-center [perspective:1200px]">
        <motion.div initial={{ x: "-90vw", rotateY: 120, rotate: -20 }} animate={{ x: 0, rotateY: 22, rotate: -5 }} transition={spring}><Avatar photo={me.photo} name={me.displayName} className="!rounded-[30px] h-56 w-40 text-5xl shadow-[0_40px_60px_-20px_rgb(0_0_0/.5)] ring-[6px] ring-paper sm:h-80 sm:w-60" /></motion.div>
        <motion.div initial={{ x: "90vw", rotateY: -120, rotate: 20 }} animate={{ x: 0, rotateY: -22, rotate: 5 }} transition={spring} className="ml-2 sm:ml-10"><Avatar photo={match.photo} name={match.name} className="!rounded-[30px] h-56 w-40 text-5xl shadow-[0_40px_60px_-20px_rgb(0_0_0/.5)] ring-[6px] ring-paper sm:h-80 sm:w-60" /></motion.div>
        <HeartScene mode="heart" on="pink" className="pointer-events-none absolute left-1/2 top-full size-52 -translate-x-1/2 -translate-y-[62%] sm:size-80" />
      </div>
      <h2 className="mt-8 text-4xl font-extrabold sm:text-6xl">You and {match.name} match</h2>
      <div className="flex flex-wrap justify-center gap-3"><button autoFocus className="btn btn-black" onClick={() => { onClose(); router.push(`/app/chat/${match.conversationId}`); }}>Say hello</button><button className="btn btn-line" onClick={onClose}>Keep looking</button></div>
    </motion.div>
  );
}

interface Note { id: string; type: string; data: Record<string, string>; read: boolean; at: string }
const noteText = (n: Note) => ({ match: `You matched with ${n.data.name}`, missed_call: `Missed call from ${n.data.name}`, profile_approved: "Your profile is approved. People can see you now.", profile_rejected: `Your profile needs a change: ${n.data.note}`, photo_rejected: "One of your photos wasn't approved." })[n.type] ?? "";
function Notifications() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient(), router = useRouter();
  const { data = [] } = useQuery<Note[]>({ queryKey: ["notifications"], queryFn: () => api("/notifications") });
  const unread = data.filter((n) => !n.read).length;
  return <><button onClick={() => { setOpen(true); if (unread) api("/notifications", { method: "POST" }).catch(() => {}); }} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} className="relative grid size-12 place-items-center rounded-full hover:bg-pink-soft md:hover:bg-white/15"><Bell className="size-6" />{unread > 0 && <span className="absolute right-2 top-2 size-3 rounded-full bg-pink ring-2 ring-paper md:ring-ink" />}</button>
    <Modal open={open} onClose={() => { setOpen(false); qc.invalidateQueries({ queryKey: ["notifications"] }); }} title="Notifications">
      {data.length ? <ul className="grid gap-1">{data.map((n) => <li key={n.id}><button onClick={() => { setOpen(false); router.push(n.data.conversationId ? `/app/chat/${n.data.conversationId}` : "/app/profile"); }} className={`flex w-full justify-between gap-4 rounded-2xl p-4 text-left text-ink hover:bg-pink-soft ${n.read ? "" : "font-semibold"}`}><span>{noteText(n)}</span><span className="shrink-0 text-sm font-normal text-mute">{whenOf(n.at)}</span></button></li>)}</ul> : <p className="text-mute">Matches, missed calls and profile updates will show up here.</p>}</Modal></>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const me = useMe();
  const ready = me.data?.onboarding === "done";
  const { data: chats } = useQuery<ChatSummary[]>({ queryKey: ["chats"], queryFn: () => api("/chats"), enabled: ready });
  const { data: likes } = useQuery<ProfileCard[]>({ queryKey: ["likes"], queryFn: () => api("/likes/received"), enabled: me.data?.moderation === "approved" });
  const [match, setMatch] = useState<MatchInfo | null>(null);
  const onMatch = useCallback((m: MatchInfo) => setMatch(m), []);
  useEffect(() => { const f = (e: Event) => setMatch((e as CustomEvent).detail); addEventListener("oc:match", f); return () => removeEventListener("oc:match", f); }, []);
  useEffect(() => { if (me.data && me.data.onboarding !== "done") router.replace(`/onboarding/${me.data.onboarding}`); }, [me.data, router]);
  if (me.error) return <Failed error={me.error} retry={() => me.refetch()} />;
  if (!me.data || !ready) return <Loading />;
  const unread = chats?.reduce((n, c) => n + c.unread, 0) ?? 0;
  const items = [["Discover", "/app/discover", null, 0], ["Likes", "/app/likes", Heart, likes?.length ?? 0], ["Chats", "/app/matches", MessageCircle, unread], ["Profile", "/app/profile", SquareUser, 0], ["Settings", "/app/settings", Settings, 0]] as const;
  const active = (h: string) => path.startsWith(h) || (h === "/app/matches" && path.startsWith("/app/chat")) || (h === "/app/settings" && path === "/app/blocked");
  const inChat = path.startsWith("/app/chat");
  return (
    <RealtimeProvider onMatch={onMatch}><CallProvider>
      <div className="min-h-dvh bg-app md:pl-28 lg:pl-72">
        <aside className="fixed inset-y-3 left-3 z-30 hidden w-22 flex-col rounded-[32px] bg-ink px-3 py-7 text-paper md:flex lg:w-64 lg:px-4">
          <Link href="/app/discover" aria-label="OfficeCrush" className="flex items-center gap-2.5 px-2 font-display text-xl font-bold tracking-tight"><Mark className="w-10 shrink-0" /><span className="hidden lg:inline">OfficeCrush</span></Link>
          <nav aria-label="App" className="mt-10 grid gap-2">{items.map(([l, h, Icon, n]) => (
            <Link key={h} href={h} aria-current={active(h) ? "page" : undefined} className={`relative isolate flex min-h-13 items-center justify-center gap-4 rounded-full px-4 font-semibold lg:justify-start ${active(h) ? "text-ink" : "hover:bg-white/12"}`}>
              {active(h) && <motion.span layoutId="nav" className="absolute inset-0 -z-10 rounded-full bg-pink" transition={{ type: "spring", duration: .45, bounce: .2 }} />}
              <span className="relative">{Icon ? <Icon className="size-6" /> : <Mark className="w-8" />}</span><span className="sr-only lg:not-sr-only">{l}</span>
              {n > 0 && <span className={`relative ml-auto hidden min-w-6 rounded-full px-2 text-center text-sm lg:block ${active(h) ? "bg-ink text-paper" : "bg-pink text-ink"}`}>{n}</span>}
              {n > 0 && <span className="absolute right-3 top-2 size-3 rounded-full bg-pink ring-2 ring-ink lg:hidden" />}</Link>))}</nav>
          <div className="mt-auto flex flex-col items-center gap-3 lg:flex-row"><Notifications /><span className="hidden truncate font-semibold lg:block">{me.data.displayName}</span></div>
        </aside>
        {!inChat && <header className="flex h-16 items-center justify-between px-4 md:hidden"><Link href="/app/discover" aria-label="OfficeCrush"><Mark className="w-12" /></Link><Notifications /></header>}
        <main className={inChat ? "" : "pb-28 md:pb-0"}>{children}</main>
        {!inChat && <nav aria-label="App" className="fixed inset-x-3 bottom-3 z-30 flex justify-between rounded-full bg-ink p-1.5 text-paper md:hidden">{items.map(([l, h, Icon, n]) => (
          <Link key={h} href={h} aria-label={n ? `${l}, ${n} new` : l} aria-current={active(h) ? "page" : undefined} className={`relative isolate grid h-14 flex-1 place-items-center rounded-full ${active(h) ? "text-ink" : ""}`}>
            {active(h) && <motion.span layoutId="nav-m" className="absolute inset-0 -z-10 rounded-full bg-pink" transition={{ type: "spring", duration: .45, bounce: .2 }} />}
            <span className="relative">{Icon ? <Icon className="size-6" /> : <Mark className="w-8" />}</span>{n > 0 && <span className="absolute right-3 top-2 size-3 rounded-full bg-pink ring-2 ring-ink" />}</Link>))}</nav>}
      </div>
      <AnimatePresence>{match && <MatchOverlay match={match} me={me.data} onClose={() => setMatch(null)} />}</AnimatePresence>
    </CallProvider></RealtimeProvider>
  );
}
