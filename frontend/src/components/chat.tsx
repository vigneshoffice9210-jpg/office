"use client";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Info, Phone, PhoneMissed, Video } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage, ProfileCard } from "@shared/types";
import { api, timeOf, whenOf } from "./api";
import { useCall } from "./calls";
import { Composer } from "./chat-composer";
import { Bubble, MessageMenu, PhotoViewer } from "./chat-message";
import { Mark, Loading } from "./mark";
import { PassPhoto, PersonDetails, SafetyActions } from "./person";
import { useToast } from "./providers";
import { useEvent, useSocket, type History } from "./realtime";
import { useChats } from "./shell";
import { Avatar, Button, Empty, Failed, Modal, useAction } from "./ui";

export function ChatList({ current }: { current?: string }) {
  const { data, error, refetch } = useChats();
  if (error) return <Failed error={error} retry={refetch} />;
  if (!data) return <div className="grid gap-3 p-2">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-20" />)}</div>;
  if (!data.length) return <Empty title="No matches yet" action={<Link href="/app/discover" className="btn btn-black">Go to Discover</Link>}>When you and someone else like each other, your chat opens here.</Empty>;
  return <ul className="grid gap-1">{data.map((c) => (
    <motion.li layout="position" key={c.id}><Link href={`/app/chat/${c.id}`} aria-current={current === c.id ? "page" : undefined} className={`flex items-center gap-4 rounded-3xl p-3 ${current === c.id ? "bg-pink" : "hover:bg-pink-soft"}`}>
      <span className="relative"><Avatar photo={c.person.photo} name={c.person.displayName} className="size-16" />{c.online && <span className="absolute bottom-0.5 right-0.5 size-4 rounded-full bg-pink ring-[3px] ring-paper"><span className="sr-only">Online</span></span>}</span>
      <span className="min-w-0 flex-1"><span className="flex justify-between gap-3"><span className="truncate font-display text-lg font-bold">{c.person.displayName}</span><span className={`shrink-0 text-sm ${current === c.id ? "" : "text-mute"}`}>{whenOf(c.last?.at ?? c.matchedAt)}</span></span>
        <span className={`flex items-center justify-between gap-3 ${c.unread ? "font-semibold" : current === c.id ? "" : "text-mute"}`}><span className="truncate">{c.last ? `${c.last.mine ? "You: " : ""}${c.last.text}` : "You matched. Say hello."}</span>{c.unread > 0 && <span className="min-w-6 rounded-full bg-ink px-2 text-center text-sm text-paper">{c.unread}</span>}</span></span></Link></motion.li>))}</ul>;
}

type Pending = { key: string; kind: "text" | "file" | "voice" | "sticker" | "giphy"; text: string; file?: File; src?: string; reply: ChatMessage | null; failed: boolean };
const GAP = 30 * 60_000;
const dayOf = (iso: string) => { const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000); return `${days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? d.toLocaleDateString([], { weekday: "long" }) : d.toLocaleDateString([], { day: "numeric", month: "long" })} ${timeOf(iso)}`; };
const callText = (m: ChatMessage) => {
  const c = m.call!, kind = c.kind === "video" ? "Video call" : "Voice call";
  if (c.status === "completed") return `${kind}, ${c.seconds < 60 ? `${c.seconds} sec` : `${Math.floor(c.seconds / 60)} min`}`;
  return m.mine ? (c.status === "declined" ? `${kind} declined` : c.status === "cancelled" ? `${kind} cancelled` : `${kind}, no answer`) : c.status === "declined" ? `You declined a ${kind.toLowerCase()}` : `Missed ${kind.toLowerCase()}`;
};

export function ChatRoom({ id }: { id: string }) {
  const router = useRouter(), qc = useQueryClient(), socket = useSocket(), toast = useToast(), call = useCall();
  const chat = useQuery<{ id: string; matchId: string; online: boolean; person: ProfileCard }>({ queryKey: ["chat", id], queryFn: () => api(`/chats/${id}`) });
  const hist = useInfiniteQuery({ queryKey: ["messages", id], queryFn: ({ pageParam }) => api<History["pages"][0]>(`/chats/${id}/messages${pageParam ? `?before=${pageParam}` : ""}`), initialPageParam: null as string | null, getNextPageParam: (p) => p.cursor });
  const [reply, setReply] = useState<ChatMessage | null>(null), [menu, setMenu] = useState<{ id: string; box: DOMRect } | null>(null), [photo, setPhoto] = useState<string | null>(null), [pending, setPending] = useState<Pending[]>([]), [typing, setTyping] = useState(false), [online, setOnline] = useState(false), [info, setInfo] = useState(false), [leaving, setLeaving] = useState(false);
  const scroller = useRef<HTMLDivElement>(null), chain = useRef(Promise.resolve()), // one at a time, so messages arrive in the order they were sent
    typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined), anchor = useRef<number | null>(null);
  const leave = useAction();
  const messages = [...(hist.data?.pages ?? [])].reverse().flatMap((p) => p.messages);
  const lastId = messages.at(-1)?.id, picked = menu && messages.find((m) => m.id === menu.id);

  useEffect(() => { if (!socket) return; const join = () => socket.emit("chat:join", { conversationId: id }, (r: any) => setOnline(!!r?.online)); if (socket.connected) join(); socket.on("connect", join); return () => { socket.off("connect", join); }; }, [socket, id]);
  useEvent("typing:update", useCallback((d: any) => { if (d.conversationId !== id) return; setTyping(d.typing); clearTimeout(typingTimer.current); if (d.typing) typingTimer.current = setTimeout(() => setTyping(false), 4000); }, [id]));
  useEvent("presence:update", useCallback((d: any) => { if (d.conversationId === id) setOnline(d.online); }, [id]));
  useEvent("match:closed", useCallback((d: any) => { if (d.conversationId === id) { toast("This chat has closed"); router.replace("/app/matches"); } }, [id, router, toast]));
  // Mark as read when something new arrives and the tab is actually being looked at.
  useEffect(() => {
    const read = () => { const l = messages.at(-1); if (l && !l.mine && !l.readAt && document.visibilityState === "visible") api(`/chats/${id}/read`, { method: "POST" }).then(() => qc.invalidateQueries({ queryKey: ["chats"] })).catch(() => {}); };
    read(); if (messages.at(-1) && !messages.at(-1)!.mine) setTyping(false);
    document.addEventListener("visibilitychange", read); return () => document.removeEventListener("visibilitychange", read);
  }, [lastId, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const s = scroller.current; if (s) s.scrollTop = s.scrollHeight; }, [lastId, pending.length, typing, id]);
  useLayoutEffect(() => { const s = scroller.current; if (s && anchor.current !== null) { s.scrollTop = s.scrollHeight - anchor.current; anchor.current = null; } }, [hist.data?.pages.length]);

  const deliver = async (p: Pending) => {
    setPending((x) => x.map((y) => (y.key === p.key ? { ...y, failed: false } : y)));
    try {
      const replyTo = p.reply?.id ?? null; let m: ChatMessage;
      if (p.file || p.kind === "giphy") { const form = new FormData(); form.set("clientKey", p.key); if (replyTo) form.set("replyTo", replyTo); if (p.file) form.set("file", p.file); else form.set("giphy", p.text); m = await api(`/chats/${id}/media`, { form }); }
      else m = await api(`/chats/${id}/messages`, { body: { ...(p.kind === "text" ? { text: p.text } : { sticker: p.text }), clientKey: p.key, replyTo } });
      qc.setQueryData<History>(["messages", id], (h) => !h || h.pages.some((g) => g.messages.some((x) => x.id === m.id)) ? h : { ...h, pages: [{ ...h.pages[0], messages: [...h.pages[0].messages, m] }, ...h.pages.slice(1)] });
      setPending((x) => x.filter((y) => y.key !== p.key)); if (p.file && p.src) URL.revokeObjectURL(p.src);
      qc.invalidateQueries({ queryKey: ["chats"] });
    } catch (e: any) { setPending((x) => x.map((y) => (y.key === p.key ? { ...y, failed: true } : y))); toast(e.message); }
  };
  const queue = (kind: Pending["kind"], text: string, x: Partial<Pending> = {}) => { const p: Pending = { key: newKey(), kind, text, reply, failed: false, ...x }; setPending((l) => [...l, p]); chain.current = chain.current.then(() => deliver(p)); setReply(null); };
  const patch = (fn: (l: ChatMessage[]) => ChatMessage[]) => qc.setQueryData<History>(["messages", id], (h) => h && { ...h, pages: h.pages.map((g) => ({ ...g, messages: fn(g.messages) })) });
  const react = async (m: ChatMessage, emoji: string | null) => {
    patch((l) => l.map((x) => (x.id === m.id ? { ...x, reactions: [...x.reactions.filter((r) => !r.mine), ...(emoji ? [{ emoji, mine: true }] : [])] } : x)));
    try { await api(`/chats/${id}/messages/${m.id}/reaction`, { method: "PUT", body: { emoji } }); } catch (e: any) { toast(e.message); qc.invalidateQueries({ queryKey: ["messages", id] }); }
  };
  const unsend = async (m: ChatMessage) => { try { await api(`/chats/${id}/messages/${m.id}`, { method: "DELETE" }); patch((l) => l.filter((x) => x.id !== m.id)); if (reply?.id === m.id) setReply(null); } catch (e: any) { toast(e.message); } };

  if (chat.error) return <Empty title="This chat isn't available" action={<Link href="/app/matches" className="btn btn-black">See your chats</Link>}>It may have been closed by an unmatch or a block.</Empty>;
  if (!chat.data) return <Loading />;
  const p = chat.data.person, peer = { name: p.displayName, photo: p.photos[0] ?? null };
  const icon = "grid size-12 place-items-center rounded-full hover:bg-pink disabled:opacity-40";
  return (
    <section aria-label={`Chat with ${p.displayName}`} className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden bg-paper md:h-[calc(100dvh-1.500rem)] md:rounded-[32px] md:shadow-[var(--shadow-soft)]">
      <header className="flex items-center gap-1 border-b border-line px-2 py-2.5 sm:px-5"><Link href="/app/matches" aria-label="Back to chats" className={`${icon} lg:hidden`}><ArrowLeft /></Link>
        <button onClick={() => setInfo(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-full py-1 pl-1 pr-4 text-left hover:bg-pink-soft"><Avatar photo={peer.photo} name={peer.name} className="size-12" /><span className="min-w-0"><span className="block truncate font-display text-xl font-bold leading-tight">{p.displayName}</span><span className="block text-sm text-mute">{typing ? "Typing" : online ? "Online" : "Offline"}</span></span></button>
        <button disabled={call.busy} onClick={() => call.start(id, "audio", peer)} aria-label={`Voice call ${p.displayName}`} className={icon}><Phone /></button><button disabled={call.busy} onClick={() => call.start(id, "video", peer)} aria-label={`Video call ${p.displayName}`} className={icon}><Video /></button><button onClick={() => setInfo(true)} aria-label={`About ${p.displayName}`} className={`${icon} hidden sm:grid`}><Info /></button></header>
      <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-5 sm:px-8"><div className="mx-auto flex max-w-3xl flex-col gap-0.5">
        {hist.hasNextPage && <Button tone="line" className="btn-sm mb-4 self-center" busy={hist.isFetchingNextPage} onClick={() => { anchor.current = scroller.current!.scrollHeight - scroller.current!.scrollTop; hist.fetchNextPage(); }}>Load earlier messages</Button>}
        {hist.data && !messages.length && !pending.length && <div className="grid justify-items-center gap-3 py-14 text-center"><Mark className="w-24" /><p className="text-lg font-semibold">You and {p.displayName} like each other.</p><p className="text-mute">{p.sharedInterests.length ? `You're both into ${p.sharedInterests[0].toLowerCase()}. That's a good place to start.` : "Ask about something on their profile."}</p></div>}
        {messages.map((m, i) => { const prev = messages[i - 1], next = messages[i + 1], far = (a?: ChatMessage, b?: ChatMessage) => !a || !b || +new Date(b.sentAt) - +new Date(a.sentAt) > GAP || new Date(a.sentAt).toDateString() !== new Date(b.sentAt).toDateString();
          const broke = far(prev, m), first = broke || prev.mine !== m.mine || prev.type === "call", end = far(m, next) || next.mine !== m.mine || next.type === "call"; return (
          <div key={m.id} className={`flex flex-col ${first && !broke ? "mt-2.5" : ""}`}>{broke && <p className="mb-3 mt-5 self-center text-xs font-medium text-mute">{dayOf(m.sentAt)}</p>}
            {m.type === "call" ? <p className="my-2 flex items-center gap-2 self-center rounded-full border-2 border-line px-4 py-1.5 text-[.95rem]">{m.call!.kind === "video" ? <Video className="size-4" /> : m.call!.status === "completed" ? <Phone className="size-4" /> : <PhoneMissed className="size-4" />}{callText(m)}<span className="text-mute">{timeOf(m.sentAt)}</span></p>
              : <Bubble m={m} first={first} last={end} name={p.displayName} photo={peer.photo} onReact={(e) => react(m, e)} onReply={() => setReply(m)} onMenu={(box) => setMenu({ id: m.id, box })} onOpen={() => setPhoto(m.media!.src)} />}
            {m.id === lastId && m.mine && m.type !== "call" && !pending.length && <p className="mt-0.5 self-end pr-2 text-xs text-mute">{m.readAt ? "Seen" : "Sent"}</p>}</div>); })}
        {pending.map((m) => <div key={m.key} className="mt-1 flex max-w-[76%] flex-col items-end self-end">{m.src ? <img src={m.src} alt={m.kind === "file" ? "Photo you're sending" : "GIF you're sending"} className={`max-h-72 w-52 rounded-[24px] object-cover ${m.failed ? "opacity-50" : "animate-pulse"}`} /> : <p className="whitespace-pre-wrap break-words rounded-[22px] bg-pink-mid px-4 py-2 [overflow-wrap:anywhere]">{m.text}</p>}<p className="pr-2 text-xs text-mute">{m.failed ? <button className="min-h-9 font-semibold text-pink-deep underline" onClick={() => deliver(m)}>Not sent. Try again</button> : "Sending"}</p></div>)}
        <AnimatePresence>{typing && <motion.div initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="ml-10 mt-2 self-start rounded-[24px] bg-[#f1e8ed] px-5 py-3"><Mark loading className="w-7" /><span className="sr-only">{p.displayName} is typing</span></motion.div>}</AnimatePresence>
      </div></div>
      <Composer name={p.displayName} reply={reply} onCancelReply={() => setReply(null)} onText={(t) => queue("text", t)} onFile={(file) => queue("file", "", { file, src: URL.createObjectURL(file) })} onVoice={(file) => queue("voice", "Voice message", { file })} onSticker={(s) => queue("sticker", s, { src: `/stickers/${s}.webp` })} onGiphy={(g, src) => queue("giphy", g, { src })} onTyping={(on) => socket?.emit("typing", { conversationId: id, typing: on })} />
      {menu && picked && <MessageMenu key={menu.id} m={picked} box={menu.box} onClose={() => setMenu(null)} onReact={(e) => react(picked, e)} onReply={() => setReply(picked)} onUnsend={() => unsend(picked)} onCopy={() => navigator.clipboard.writeText(picked.text).then(() => toast("Copied"), () => toast("Copying isn't allowed here"))} />}
      {photo && <PhotoViewer src={photo} onClose={() => setPhoto(null)} />}
      <Modal open={info} onClose={() => setInfo(false)} title={`${p.displayName}, ${p.age}`}><div className="pass mb-6 aspect-[4/5]"><PassPhoto p={p} /></div><PersonDetails p={p} />
        <div className="mt-8 flex flex-wrap gap-6 border-t-2 border-line pt-5"><button className="link" onClick={() => { setInfo(false); setLeaving(true); }}>Unmatch</button><SafetyActions person={p} conversationId={id} onGone={() => router.replace("/app/matches")} /></div></Modal>
      <Modal open={leaving} onClose={() => setLeaving(false)} title={`Unmatch ${p.displayName}?`}><p>Your chat closes for both of you, and you won't be shown to each other again. This can't be undone.</p>
        <div className="mt-6 flex gap-3"><Button busy={leave.busy} onClick={() => leave.run(async () => { await api(`/matches/${chat.data!.matchId}`, { method: "DELETE" }); router.replace("/app/matches"); })}>Unmatch</Button><Button tone="line" onClick={() => setLeaving(false)}>Keep chatting</Button></div></Modal>
    </section>
  );
}
/** crypto.randomUUID only exists on https and localhost. */
function newKey() { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; }
