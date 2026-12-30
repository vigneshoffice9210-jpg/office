import { useQuery } from "@tanstack/react-query";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Camera, Heart, ImagePlus, Mic, Smile, SwitchCamera, Upload as UploadIcon, X } from "lucide-react-native";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Keyboard, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { STICKERS } from "@shared/stickers";
import type { ChatMessage } from "@shared/types";
import { api, source, type Upload } from "@/lib/api";
import { lighter, pickPhotos } from "@/lib/photos";
import { C, F, SHADOW, WIDE } from "@/lib/theme";
import { EmojiPicker, SearchBox } from "./emoji";
import { Mark } from "./mark";
import { Portal } from "./portal";
import { Btn, IconBtn, Row, T, toast } from "./ui";
import { Recorder } from "./voice";

function GifPicker({ onSticker, onGiphy, onUpload }: { onSticker: (id: string) => void; onGiphy: (id: string, preview: string) => void; onUpload: () => void }) {
  const [q, setQ] = useState(""), find = useDeferredValue(q.trim().toLowerCase()), [term, setTerm] = useState("");
  useEffect(() => { const t = setTimeout(() => setTerm(find), 350); return () => clearTimeout(t); }, [find]);
  const web = useQuery<{ search: boolean; items: { id: string; title: string; preview: string }[] }>({ queryKey: ["gifs", term], queryFn: () => api(`/gifs?q=${encodeURIComponent(term)}`), staleTime: 300_000, retry: false });
  const mine = STICKERS.filter(([, name, words]) => !find || `${name} ${words}`.toLowerCase().includes(find)), items = web.data?.items ?? [];
  const cell = ({ pressed }: { pressed: boolean }) => ({ width: "31.8%", aspectRatio: 1, borderRadius: 16, overflow: "hidden", backgroundColor: C.pinkSoft, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? .95 : 1 }] }) as const, img = { width: "100%", height: "100%" } as const;
  return <View style={{ flex: 1 }}><SearchBox label="Search GIFs" value={q} onChange={setQ} /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}><View style={{ flexDirection: "row", flexWrap: "wrap", gap: "2.3%", rowGap: 8 }}>
    {!find && <Pressable accessibilityRole="button" onPress={onUpload} style={cell}><UploadIcon size={24} color={C.ink} /><T w={600} size={13.5} style={{ marginTop: 6 }}>From phone</T></Pressable>}
    {mine.map(([id, name]) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Send GIF: ${name}`} onPress={() => onSticker(id)} style={cell}><Image source={source(`/stickers/${id}.webp`)} style={img} contentFit="cover" /></Pressable>)}
    {items.map((g) => <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`Send GIF: ${g.title}`} onPress={() => onGiphy(g.id, g.preview)} style={cell}><Image source={source(g.preview)} style={img} contentFit="cover" /></Pressable>)}</View>
    {!!find && !mine.length && !items.length && !web.isFetching && <T center color={C.mute} style={{ paddingVertical: 36 }}>No GIFs match that. Try “coffee” or “haha”.</T>}{web.error && <T center size={14} color={C.mute}>{web.error.message}</T>}</ScrollView>{web.data?.search && <T center size={12} color={C.mute} style={{ paddingVertical: 6, borderTopWidth: 1, borderColor: C.line }}>Powered by GIPHY</T>}</View>;
}

/** Live camera: preview, capture, then send or retake. */
function CameraBox({ onClose, onSend }: { onClose: () => void; onSend: (f: Upload) => void }) {
  const [permission, ask] = useCameraPermissions(), cam = useRef<CameraView>(null), i = useSafeAreaInsets(), [facing, setFacing] = useState<"front" | "back">("front"), [ready, setReady] = useState(false), [shot, setShot] = useState<{ uri: string; width: number; height: number } | null>(null), [busy, setBusy] = useState(false), asked = useRef(false);
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain && !asked.current) { asked.current = true; void ask(); } }, [permission, ask]);
  const snap = async () => { setBusy(true); try { const p = await cam.current?.takePictureAsync({ quality: .9 }); if (p) setShot(p); } catch { toast("The photo didn't work. Try again"); } finally { setBusy(false); } };
  const send = async () => { setBusy(true); try { onSend(await lighter(shot!.uri, shot!.width, shot!.height, "image/jpeg")); onClose(); } catch { setBusy(false); toast("The photo didn't work. Try again"); } };
  const denied = permission && !permission.granted, tool = { backgroundColor: "rgba(255,255,255,.15)" };
  return <Portal level={2} onBack={onClose}><View accessibilityLabel="Take a photo" style={{ flex: 1, backgroundColor: C.ink, paddingBottom: i.bottom }}><View style={{ flex: 1 }}>
    {shot ? <Image source={{ uri: shot.uri }} contentFit="contain" accessibilityLabel="The photo you just took" style={{ flex: 1 }} /> : denied ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 20, padding: 32 }}><Camera size={48} color={C.pink} /><T center color={C.paper}>Camera access is off. Allow it for OfficeCrush to take photos here.</T><Btn tone="white" onPress={() => (permission.canAskAgain ? void ask() : void Linking.openSettings())}>{permission.canAskAgain ? "Allow the camera" : "Open settings"}</Btn></View>
      : permission ? <><CameraView ref={cam} facing={facing} mirror={facing === "front"} onCameraReady={() => setReady(true)} onMountError={() => toast("The camera is busy or couldn't start")} style={{ flex: 1 }} />{!ready && <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}><Mark loading w={64} /></View>}</> : null}
    <IconBtn label="Close camera" onPress={onClose} style={{ position: "absolute", left: 16, top: i.top + 12, backgroundColor: "rgba(0,0,0,.5)" }}><X color={C.paper} /></IconBtn></View>
    <Row gap={40} style={{ minHeight: 128, justifyContent: "center" }}>{shot ? <><Btn tone="white" onPress={() => { setShot(null); setReady(false); }}>Retake</Btn><Btn tone="pink" busy={busy} onPress={send}>Send photo</Btn></> : !denied && <><View style={{ width: 48 }} /><Pressable accessibilityRole="button" accessibilityLabel="Take photo" disabled={!ready || busy} onPress={snap} style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: C.paper, padding: 6, opacity: ready && !busy ? 1 : .4, transform: [{ scale: pressed ? .9 : 1 }] })}><LinearGradient colors={[C.pinkTop, C.pink]} style={{ flex: 1, borderRadius: 40 }} /></Pressable><IconBtn label="Switch camera" onPress={() => setFacing(facing === "front" ? "back" : "front")} style={tool}><SwitchCamera color={C.paper} /></IconBtn></>}</Row></View></Portal>;
}

const MAX_AT_ONCE = 6;
export interface ComposerProps { name: string; reply: ChatMessage | null; onCancelReply: () => void; onText: (t: string) => void; onFile: (f: Upload) => void; onVoice: (f: Upload) => void; onSticker: (id: string) => void; onGiphy: (id: string, preview: string) => void; onTyping: (on: boolean) => void }
export function Composer({ name, reply, onCancelReply, onText, onFile, onVoice, onSticker, onGiphy, onTyping }: ComposerProps) {
  const [text, setText] = useState(""), [panel, setPanel] = useState<null | "emoji" | "gif">(null), [camera, setCamera] = useState(false), [recording, setRecording] = useState(false), [draft, setDraft] = useState<Upload[]>([]), [focus, setFocus] = useState(false), area = useRef<TextInputInstance>(null), typedAt = useRef(0), caret = useRef({ start: 0, end: 0 });
  useEffect(() => { if (reply) area.current?.focus(); }, [reply]);
  const type = (v: string) => { setText(v); if (v && Date.now() - typedAt.current > 2000) { typedAt.current = Date.now(); onTyping(true); } };
  const insert = (e: string) => { const { start, end } = caret.current, s = Math.min(start, text.length); if (text.length + e.length > 2000) return; caret.current = { start: s + e.length, end: s + e.length }; type(text.slice(0, s) + e + text.slice(Math.max(s, Math.min(end, text.length)))); };
  const add = async () => { setPanel(null); try { const got = await pickPhotos(MAX_AT_ONCE - draft.length); setDraft((d) => [...d, ...got].slice(0, MAX_AT_ONCE)); } catch { toast("Those photos couldn't be opened. Try others"); } };
  const send = () => { const t = text.trim(); if (!t && !draft.length) return; draft.forEach(onFile); setDraft([]); if (t) onText(t); setText(""); caret.current = { start: 0, end: 0 }; setPanel(null); typedAt.current = 0; onTyping(false); };
  const open = (p: "emoji" | "gif") => { Keyboard.dismiss(); setPanel(panel === p ? null : p); }, full = !!text.trim() || draft.length > 0;
  const tool = (label: string, onPress: () => void, icon: React.ReactNode, on = false) => <IconBtn size={38} label={label} state={{ expanded: on }} onPress={onPress} style={on && { backgroundColor: C.pinkMid }}>{icon}</IconBtn>;
  return <View style={[WIDE, { maxWidth: 720, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12 }]}>
    {panel && <Animated.View entering={FadeInDown.duration(180)} accessibilityLabel={panel === "emoji" ? "Emoji" : "GIFs"} style={{ height: 340, borderRadius: 28, backgroundColor: C.paper, paddingTop: 12, marginBottom: 8, borderWidth: 1, borderColor: C.line, overflow: Platform.OS === "android" ? "hidden" : "visible", ...SHADOW }}>{panel === "emoji" ? <EmojiPicker onPick={insert} /> : <GifPicker onUpload={add} onSticker={(id) => { onSticker(id); setPanel(null); }} onGiphy={(id, p) => { onGiphy(id, p); setPanel(null); }} />}</Animated.View>}
    {reply && <Row style={{ marginBottom: 8, borderRadius: 16, backgroundColor: C.pinkSoft, paddingVertical: 6, paddingLeft: 16, paddingRight: 6 }}><View style={{ flex: 1 }}><T w={600} size={14}>Replying to {reply.mine ? "yourself" : name}</T><T size={14} color={C.mute} numberOfLines={1}>{reply.type === "photo" ? "Photo" : reply.type === "gif" ? "GIF" : reply.type === "voice" ? "Voice message" : reply.text}</T></View><IconBtn size={40} label="Cancel reply" onPress={onCancelReply}><X size={20} color={C.ink} /></IconBtn></Row>}
    {draft.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8, flexGrow: 0 }} contentContainerStyle={{ gap: 10, padding: 6 }}>{draft.map((d, i) => <View key={d.uri}><Image source={{ uri: d.uri }} contentFit="cover" accessibilityLabel={`Photo ${i + 1} to send`} style={{ width: 80, height: 80, borderRadius: 16 }} /><IconBtn size={28} label={`Remove photo ${i + 1}`} onPress={() => setDraft((l) => l.filter((x) => x !== d))} style={{ position: "absolute", right: -5, top: -5, backgroundColor: C.ink, borderWidth: 2, borderColor: C.paper }}><X size={15} color={C.paper} /></IconBtn></View>)}</ScrollView>}
    {recording ? <Recorder onClose={() => setRecording(false)} onSend={onVoice} onError={toast} /> : <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 2, borderRadius: 28, borderWidth: 2, borderColor: focus ? C.ink : C.line, backgroundColor: C.paper, padding: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open camera" onPress={() => { setPanel(null); Keyboard.dismiss(); setCamera(true); }} style={({ pressed }) => ({ width: 44, height: 44, transform: [{ scale: pressed ? .9 : 1 }] })}><LinearGradient colors={[C.pinkTop, C.pink]} locations={[0, .7]} style={{ flex: 1, borderRadius: 22, alignItems: "center", justifyContent: "center" }}><Camera size={20} color={C.ink} /></LinearGradient></Pressable>
      <TextInput ref={area} accessibilityLabel={`Message ${name}`} multiline maxLength={2000} value={text} onChangeText={type} onSelectionChange={(e) => { if (focus) caret.current = e.nativeEvent.selection; }} onFocus={() => { setFocus(true); setPanel(null); }} onBlur={() => setFocus(false)} placeholder="Message" placeholderTextColor={C.mute} cursorColor={C.pink} style={{ flex: 1, minWidth: 0, minHeight: 44, maxHeight: 144, paddingHorizontal: 8, paddingTop: 11, paddingBottom: 10, fontFamily: F[400], fontSize: 16, lineHeight: 22, color: C.ink }} />
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 44 }}>{!full && tool("Record a voice message", () => { setPanel(null); Keyboard.dismiss(); setRecording(true); }, <Mic size={22} color={C.ink} />)}
        {!text && <>{tool("Send photos", add, <ImagePlus size={22} color={C.ink} />)}{tool("Send a GIF", () => open("gif"), <View style={{ borderWidth: 2, borderColor: C.ink, borderRadius: 6, paddingHorizontal: 3 }}><T w={700} size={10.5}>GIF</T></View>, panel === "gif")}</>}
        {tool("Add emoji", () => open("emoji"), <Smile size={22} color={C.ink} />, panel === "emoji")}
        {full ? <Pressable accessibilityRole="button" accessibilityLabel="Send message" onPress={send} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12 }}><T w={700} color={C.pinkDeep}>Send</T></Pressable> : tool("Send a heart", () => onText("❤️"), <Heart size={22} color={C.ink} />)}</View></View>}
    {camera && <CameraBox onClose={() => setCamera(false)} onSend={onFile} />}</View>;
}
