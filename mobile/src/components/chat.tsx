import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { router, useIsFocused } from "expo-router";
import { ArrowLeft, Phone, PhoneMissed, Video } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, Platform, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChatMessage, ProfileCard } from "@shared/types";
import { api, attach, source, timeOf, whenOf, type Upload } from "@/lib/api";
import { useChats, type History } from "@/lib/data";
import { C, WIDE } from "@/lib/theme";
import { useCall } from "./calls";
import { Composer } from "./composer";
import { Mark } from "./mark";
import { Bubble, MessageMenu, PhotoViewer, type Box } from "./message";
import { Pass, PassPhoto, PersonDetails, SafetyActions } from "./person";
import { useEvent, useSocket } from "./realtime";
import { Avatar, Btn, Dialog, Empty, Failed, IconBtn, Link, Loading, Row, Skeleton, T, toast, useAction } from "./ui";

export function ChatList() {
  const { data, error, refetch } = useChats();
  if (error) return <Failed error={error} retry={refetch} />;
  if (!data) return <View style={{ gap: 12 }}>{[1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 80 }} />)}</View>;
  if (!data.length) return <Empty title="No matches yet" action={<Btn onPress={() => router.navigate("/discover")}>Go to Discover</Btn>}>When you and someone else like each other, your chat opens here.</Empty>;
  return <View style={{ gap: 4 }}>{data.map((c) => <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.person.displayName}${c.online ? ", online" : ""}${c.unread ? `, ${c.unread} unread` : ""}. ${c.last?.text ?? "You matched. Say hello."}`} onPress={() => router.push(`/chat/${c.id}`)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 24, padding: 12, marginHorizontal: -8, backgroundColor: pressed ? C.pinkMid : undefined })}>
    <View><Avatar photo={c.person.photo} name={c.person.displayName} size={64} />{c.online && <View style={{ position: "absolute", right: 0, bottom: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: C.pink, borderWidth: 3, borderColor: C.app }} />}</View>
    <View style={{ flex: 1 }}><Row style={{ justifyContent: "space-between" }}><T w="d700" size={18} numberOfLines={1} style={{ flex: 1 }}>{c.person.displayName}</T><T size={14} color={C.mute}>{whenOf(c.last?.at ?? c.matchedAt)}</T></Row><Row style={{ justifyContent: "space-between" }}><T w={c.unread ? 600 : 400} color={c.unread ? C.ink : C.mute} numberOfLines={1} style={{ flex: 1 }}>{c.last ? `${c.last.mine ? "You: " : ""}${c.last.text}` : "You matched. Say hello."}</T>{c.unread > 0 && <View style={{ minWidth: 24, borderRadius: 12, backgroundColor: C.ink, paddingHorizontal: 8, alignItems: "center" }}><T size={14} color={C.paper}>{c.unread}</T></View>}</Row></View></Pressable>)}</View>;
}

type Pending = { key: string; kind: "text" | "file" | "voice" | "sticker" | "giphy"; text: string; file?: Upload; src?: string; reply: ChatMessage | null; failed: boolean; at: string };
const GAP = 30 * 60_000;
const dayOf = (iso: string) => { const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000); return `${days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? d.toLocaleDateString([], { weekday: "long" }) : d.toLocaleDateString([], { day: "numeric", month: "long" })} ${timeOf(iso)}`; };
const callText = (m: ChatMessage) => {
  const c = m.call!, kind = c.kind === "video" ? "Video call" : "Voice call";
  if (c.status === "completed") return `${kind}, ${c.seconds < 60 ? `${c.seconds} sec` : `${Math.floor(c.seconds / 60)} min`}`;
  return m.mine ? (c.status === "declined" ? `${kind} declined` : c.status === "cancelled" ? `${kind} cancelled` : `${kind}, no answer`) : c.status === "declined" ? `You declined a ${kind.toLowerCase()}` : `Missed ${kind.toLowerCase()}`;
};
const far = (a?: ChatMessage, b?: ChatMessage) => !a || !b || +new Date(b.sentAt) - +new Date(a.sentAt) > GAP || new Date(a.sentAt).toDateString() !== new Date(b.sentAt).toDateString();

export function ChatRoom({ id }: { id: string }) {
  const qc = useQueryClient(), socket = useSocket(), call = useCall(), inset = useSafeAreaInsets(), focused = useIsFocused();
  const chat = useQuery<{ id: string; matchId: string; online: boolean; person: ProfileCard }>({ queryKey: ["chat", id], queryFn: () => api(`/chats/${id}`) });
  const hist = useInfiniteQuery({ queryKey: ["messages", id], queryFn: ({ pageParam }) => api<History["pages"][0]>(`/chats/${id}/messages${pageParam ? `?before=${pageParam}` : ""}`), initialPageParam: null as string | null, getNextPageParam: (p) => p.cursor });
  const [reply, setReply] = useState<ChatMessage | null>(null), [menu, setMenu] = useState<{ id: string; box: Box } | null>(null), [photo, setPhoto] = useState<string | null>(null), [pending, setPending] = useState<Pending[]>([]), [typing, setTyping] = useState(false), [online, setOnline] = useState(false), [info, setInfo] = useState(false), [leaving, setLeaving] = useState(false);
  const chain = useRef(Promise.resolve()), typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined), list = useRef<FlatList>(null), leave = useAction();
  const messages = useMemo(() => [...(hist.data?.pages ?? [])].reverse().flatMap((p) => p.messages), [hist.data]), newest = messages[messages.length - 1], picked = menu && messages.find((m) => m.id === menu.id);
  const home = () => { if (router.canGoBack()) router.back(); else router.replace("/chats"); };

  useEffect(() => { if (!socket) return; const join = () => socket.emit("chat:join", { conversationId: id }, (r: any) => setOnline(!!r?.online)); if (socket.connected) join(); socket.on("connect", join); return () => { socket.off("connect", join); }; }, [socket, id]);
  useEvent("typing:update", useCallback((d: any) => { if (d.conversationId !== id) return; setTyping(d.typing); clearTimeout(typingTimer.current); if (d.typing) typingTimer.current = setTimeout(() => setTyping(false), 4000); }, [id]));
  useEvent("presence:update", useCallback((d: any) => { if (d.conversationId === id) setOnline(d.online); }, [id]));
  useEvent("match:closed", useCallback((d: any) => { if (d.conversationId === id) { toast("This chat has closed"); home(); } }, [id])); // eslint-disable-line react-hooks/exhaustive-deps
  // Mark as read when something new arrives and the chat is actually being looked at.
  useEffect(() => {
    const read = () => { if (newest && !newest.mine && !newest.readAt && focused && AppState.currentState === "active") api(`/chats/${id}/read`, { method: "POST" }).then(() => qc.invalidateQueries({ queryKey: ["chats"] })).catch(() => {}); };
    read(); if (newest && !newest.mine) setTyping(false);
    const s = AppState.addEventListener("change", read); return () => s.remove();
  }, [newest?.id, id, focused]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { list.current?.scrollToOffset({ offset: 0, animated: true }); }, [pending.length]);

  const deliver = async (p: Pending) => {
    setPending((x) => x.map((y) => (y.key === p.key ? { ...y, failed: false } : y)));
    try {
      const replyTo = p.reply?.id ?? null; let m: ChatMessage;
      if (p.file || p.kind === "giphy") { const form = new FormData(); form.set("clientKey", p.key); if (replyTo) form.set("replyTo", replyTo); if (p.file) await attach(form, "file", p.file); else form.set("giphy", p.text); m = await api(`/chats/${id}/media`, { form }); }
      else m = await api(`/chats/${id}/messages`, { body: { ...(p.kind === "text" ? { text: p.text } : { sticker: p.text }), clientKey: p.key, replyTo } });
      qc.setQueryData<History>(["messages", id], (h) => !h || h.pages.some((g) => g.messages.some((x) => x.id === m.id)) ? h : { ...h, pages: [{ ...h.pages[0], messages: [...h.pages[0].messages, m] }, ...h.pages.slice(1)] });
      setPending((x) => x.filter((y) => y.key !== p.key)); void qc.invalidateQueries({ queryKey: ["chats"] });
    } catch (e: any) { setPending((x) => x.map((y) => (y.key === p.key ? { ...y, failed: true } : y))); toast(e.message); }
  };
  // One at a time, so messages arrive in the order they were sent.
  const queue = (kind: Pending["kind"], text: string, x: Partial<Pending> = {}) => { const p: Pending = { key: randomUUID(), kind, text, reply, failed: false, at: new Date().toISOString(), ...x }; setPending((l) => [...l, p]); chain.current = chain.current.then(() => deliver(p)); setReply(null); };
  const patch = (fn: (l: ChatMessage[]) => ChatMessage[]) => qc.setQueryData<History>(["messages", id], (h) => h && { ...h, pages: h.pages.map((g) => ({ ...g, messages: fn(g.messages) })) });
  const react = async (m: ChatMessage, emoji: string | null) => { patch((l) => l.map((x) => (x.id === m.id ? { ...x, reactions: [...x.reactions.filter((r) => !r.mine), ...(emoji ? [{ emoji, mine: true }] : [])] } : x))); try { await api(`/chats/${id}/messages/${m.id}/reaction`, { method: "PUT", body: { emoji } }); } catch (e: any) { toast(e.message); void qc.invalidateQueries({ queryKey: ["messages", id] }); } };
  const unsend = async (m: ChatMessage) => { try { await api(`/chats/${id}/messages/${m.id}`, { method: "DELETE" }); patch((l) => l.filter((x) => x.id !== m.id)); if (reply?.id === m.id) setReply(null); } catch (e: any) { toast(e.message); } };

  const shell = { flex: 1, backgroundColor: C.paper, paddingTop: inset.top } as const;
  if (chat.error) return <View style={shell}>{(chat.error as any).status === 0 ? <Failed error={chat.error} retry={() => chat.refetch()} /> : <Empty title="This chat isn't available" action={<Btn onPress={() => router.navigate("/chats")}>See your chats</Btn>}>It may have been closed by an unmatch or a block.</Empty>}</View>;
  if (!chat.data) return <View style={shell}><Loading /></View>;
  const p = chat.data.person, peer = { name: p.displayName, photo: p.photos[0] ?? null };
  const show = ({ item: m, index }: { item: ChatMessage; index: number }) => {
    const i = messages.length - 1 - index, prev = messages[i - 1], next = messages[i + 1], broke = far(prev, m), first = broke || prev.mine !== m.mine || prev.type === "call", end = far(m, next) || next.mine !== m.mine || next.type === "call", Icon = m.call?.kind === "video" ? Video : m.call?.status === "completed" ? Phone : PhoneMissed;
    return <View style={{ marginTop: first && !broke ? 10 : 2 }}>{broke && <T w={500} size={12} color={C.mute} center style={{ marginTop: 20, marginBottom: 12 }}>{dayOf(m.sentAt)}</T>}
      {m.type === "call" ? <Row gap={8} style={{ alignSelf: "center", marginVertical: 8, borderRadius: 99, borderWidth: 2, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 6 }}><Icon size={16} color={C.ink} /><T size={15}>{callText(m)}</T><T size={15} color={C.mute}>{timeOf(m.sentAt)}</T></Row> : <Bubble m={m} first={first} last={end} name={p.displayName} photo={peer.photo} onReact={(e) => react(m, e)} onReply={() => setReply(m)} onMenu={(box) => setMenu({ id: m.id, box })} onOpen={() => setPhoto(m.media!.src)} />}
      {m.id === newest?.id && m.mine && m.type !== "call" && !pending.length && <T size={12} color={C.mute} style={{ alignSelf: "flex-end", marginTop: 2, paddingRight: 8 }}>{m.readAt ? "Seen" : "Sent"}</T>}</View>;
  };
  // The list is upside down, so its "header" sits at the bottom: what's being sent, and the typing sign.
  const tail = <View>{pending.map((m) => <View key={m.key} style={{ alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "78%", marginTop: 4 }}>{m.src ? <Image source={source(m.src)} contentFit="cover" accessibilityLabel={m.kind === "file" ? "Photo you're sending" : "GIF you're sending"} style={{ width: 208, height: 220, borderRadius: 24, opacity: m.failed ? .5 : .75 }} /> : <View style={{ borderRadius: 22, backgroundColor: C.pinkMid, paddingHorizontal: 16, paddingVertical: 8 }}><T>{m.text}</T></View>}{m.failed ? <Pressable accessibilityRole="button" onPress={() => deliver(m)} style={{ minHeight: 40, justifyContent: "center", paddingRight: 8 }}><T w={600} size={13} color={C.pinkDeep} style={{ textDecorationLine: "underline" }}>Not sent. Try again</T></Pressable> : <T size={12} color={C.mute} style={{ paddingRight: 8 }}>Sending</T>}</View>)}
    {typing && <View accessibilityLabel={`${p.displayName} is typing`} style={{ alignSelf: "flex-start", marginLeft: 40, marginTop: 8, borderRadius: 24, backgroundColor: C.theirs, paddingHorizontal: 20, paddingVertical: 12 }}><Mark loading w={28} /></View>}</View>;
  const empty = <View style={{ alignItems: "center", gap: 12, paddingVertical: 56, paddingHorizontal: 16 }}><Mark w={96} /><T w={600} size={18} center>You and {p.displayName} like each other.</T><T color={C.mute} center>{p.sharedInterests.length ? `You're both into ${p.sharedInterests[0].toLowerCase()}. That's a good place to start.` : "Ask about something on their profile."}</T></View>;
  return <View style={shell}>
    <View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: C.line, paddingHorizontal: 6, paddingVertical: 8 }}><IconBtn label="Back to chats" size={44} onPress={home}><ArrowLeft color={C.ink} /></IconBtn>
      <Pressable accessibilityRole="button" accessibilityLabel={`About ${p.displayName}, ${typing ? "typing" : online ? "online" : "offline"}`} onPress={() => setInfo(true)} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 99, padding: 4, backgroundColor: pressed ? C.pinkSoft : undefined })}><Avatar photo={peer.photo} name={peer.name} size={46} /><View style={{ flex: 1 }}><T w="d700" size={19} numberOfLines={1} style={{ lineHeight: 24 }}>{p.displayName}</T><T size={14} color={C.mute} style={{ lineHeight: 18 }}>{typing ? "Typing" : online ? "Online" : "Offline"}</T></View></Pressable>
      <IconBtn disabled={call.busy} label={`Voice call ${p.displayName}`} onPress={() => call.start(id, "audio", peer)}><Phone color={C.ink} /></IconBtn><IconBtn disabled={call.busy} label={`Video call ${p.displayName}`} onPress={() => call.start(id, "video", peer)}><Video color={C.ink} /></IconBtn></View>
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-inset.bottom} style={{ flex: 1, paddingBottom: inset.bottom }}>
      {hist.error && !messages.length ? <Failed error={hist.error} retry={() => hist.refetch()} /> : hist.data && !messages.length && !pending.length ? <View style={{ flex: 1 }}>{empty}</View>
        : <FlatList ref={list} inverted data={[...messages].reverse()} keyExtractor={(m) => m.id} renderItem={show} extraData={[pending.length, newest?.readAt]} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"} style={{ flex: 1 }} contentContainerStyle={[WIDE, { maxWidth: 720, paddingHorizontal: 14, paddingVertical: 16 }]} maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }} ListHeaderComponent={tail} ListFooterComponent={hist.hasNextPage ? <Btn small tone="line" busy={hist.isFetchingNextPage} onPress={() => hist.fetchNextPage()} style={{ alignSelf: "center", marginBottom: 12 }}>Load earlier messages</Btn> : undefined} />}
      <Composer name={p.displayName} reply={reply} onCancelReply={() => setReply(null)} onText={(t) => queue("text", t)} onFile={(file) => queue("file", "", { file, src: file.uri })} onVoice={(file) => queue("voice", "Voice message", { file })} onSticker={(s) => queue("sticker", s, { src: `/stickers/${s}.webp` })} onGiphy={(g, src) => queue("giphy", g, { src })} onTyping={(on) => socket?.emit("typing", { conversationId: id, typing: on })} /></KeyboardAvoidingView>
    {menu && picked && <MessageMenu key={menu.id} m={picked} box={menu.box} onClose={() => setMenu(null)} onReact={(e) => react(picked, e)} onReply={() => setReply(picked)} onUnsend={() => unsend(picked)} onCopy={() => { void Clipboard.setStringAsync(picked.text); toast("Copied"); }} />}
    {photo && <PhotoViewer src={photo} onClose={() => setPhoto(null)} />}
    <Dialog open={info} onClose={() => setInfo(false)} title={`${p.displayName}, ${p.age}`}><Pass style={{ aspectRatio: .8, marginBottom: 24 }}><PassPhoto p={p} /></Pass><PersonDetails p={p} /><Row gap={24} style={{ marginTop: 32, borderTopWidth: 2, borderColor: C.line, paddingTop: 20 }}><Link onPress={() => { setInfo(false); setLeaving(true); }}>Unmatch</Link><SafetyActions person={p} conversationId={id} onGone={() => { setInfo(false); home(); }} /></Row></Dialog>
    <Dialog open={leaving} onClose={() => setLeaving(false)} title={`Unmatch ${p.displayName}?`} footer={<><Btn style={{ flex: 1 }} busy={leave.busy} onPress={() => leave.run(async () => { await api(`/matches/${chat.data!.matchId}`, { method: "DELETE" }); void qc.invalidateQueries({ queryKey: ["chats"] }); home(); }).then((ok) => { if (!ok) toast("That didn't work. Try again"); })}>Unmatch</Btn><Btn style={{ flex: 1, paddingHorizontal: 12 }} tone="line" onPress={() => setLeaving(false)}>Keep chatting</Btn></>}><T>Your chat closes for both of you, and you won't be shown to each other again. This can't be undone.</T></Dialog></View>;
}
