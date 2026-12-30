import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Copy, Plus, Reply, Trash2, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type HostInstance } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import type { ChatMessage } from "@shared/types";
import { source, timeOf } from "@/lib/api";
import { C, SHADOW } from "@/lib/theme";
import { EmojiPicker, onlyEmoji } from "./emoji";
import { Portal } from "./portal";
import { Avatar, IconBtn, T } from "./ui";
import { VoicePlayer } from "./voice";

const QUICK = ["❤️", "😂", "😮", "😢", "😡", "👍"], DOUBLE_TAP = 280;
export interface Box { x: number; y: number; w: number; h: number }

function Burst({ onEnd }: { onEnd: () => void }) {
  const t = useSharedValue(0); useEffect(() => { t.value = withTiming(1, { duration: 800 }, (ok) => { if (ok) scheduleOnRN(onEnd); }); }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = useAnimatedStyle(() => ({ opacity: t.value < .5 ? 1 : 2 - t.value * 2, transform: [{ translateY: -34 * Math.max(0, t.value - .4) }, { scale: t.value < .4 ? t.value * 3.75 : 1.5 - (t.value - .4) * .5 }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }, a]}><Text style={{ fontSize: 56 }}>❤️</Text></Animated.View>;
}
export function Bubble({ m, first, last, name, photo, onReact, onReply, onMenu, onOpen }: { m: ChatMessage; first: boolean; last: boolean; name: string; photo: string | null; onReact: (e: string | null) => void; onReply: () => void; onMenu: (box: Box) => void; onOpen: () => void }) {
  const box = useRef<HostInstance>(null), tap = useRef<ReturnType<typeof setTimeout>>(undefined), [burst, setBurst] = useState(0), { width } = useWindowDimensions(), x = useSharedValue(0), big = m.type === "text" && onlyEmoji(m.text), dir = m.mine ? -1 : 1;
  useEffect(() => () => clearTimeout(tap.current), []);
  const menu = () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); box.current?.measureInWindow((bx, y, w, h) => onMenu({ x: bx, y, w, h })); };
  const like = () => { const on = m.reactions.some((r) => r.mine && r.emoji === "❤️"); if (!on) setBurst((b) => b + 1); onReact(on ? null : "❤️"); };
  // One tap opens a photo, two taps like it, a long press opens the menu.
  const tapped = () => { if (tap.current) { clearTimeout(tap.current); tap.current = undefined; return like(); } tap.current = setTimeout(() => { tap.current = undefined; if (m.type === "photo") onOpen(); }, DOUBLE_TAP); };
  const swipe = Gesture.Pan().enabled(m.type !== "voice").activeOffsetX(m.mine ? [-18, 999] : [-999, 18]).failOffsetY([-12, 12]).onUpdate((e) => { x.value = dir * Math.min(70, Math.max(0, e.translationX * dir) * .5); }).onEnd((e) => { if (e.translationX * dir > 70) scheduleOnRN(onReply); x.value = withSpring(0, { duration: 300 }); });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] })), who = m.mine ? "You" : name;
  const corners = m.mine ? { borderTopRightRadius: first ? 22 : 8, borderBottomRightRadius: last ? 22 : 8 } : { borderTopLeftRadius: first ? 22 : 8, borderBottomLeftRadius: last ? 22 : 8 }, press = { onPress: tapped, onLongPress: menu, delayLongPress: 400 };
  const actions = { accessibilityActions: [{ name: "activate" }, { name: "longpress", label: "Message options" }], onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => { if (e.nativeEvent.actionName === "longpress") menu(); else if (m.type === "photo") onOpen(); } };
  return <View style={{ flexDirection: m.mine ? "row-reverse" : "row", alignItems: "flex-end", gap: 8, marginBottom: m.reactions.length ? 18 : 0 }}>
    {!m.mine && (last ? <Avatar photo={photo} name={name} size={32} /> : <View style={{ width: 32 }} />)}
    <GestureDetector gesture={swipe}><Animated.View style={[{ maxWidth: "78%", alignItems: m.mine ? "flex-end" : "flex-start" }, slide]}>
      {m.reply && <View style={{ marginBottom: 4, maxWidth: "100%", alignItems: m.mine ? "flex-end" : "flex-start" }}><T size={12} color={C.mute} style={{ paddingHorizontal: 8 }}>{who} replied to {m.reply.mine ? (m.mine ? "yourself" : "you") : m.mine ? name : "their own message"}</T><View style={{ marginTop: 4, borderRadius: 16, backgroundColor: C.pinkSoft, paddingHorizontal: 14, paddingVertical: 6 }}><T size={14} color={C.mute} numberOfLines={1}>{m.reply.text}</T></View></View>}
      <View ref={box} collapsable={false} testID={`m-${m.id}`}>
        {m.media ? <Pressable {...press} {...actions} accessibilityRole="imagebutton" accessibilityLabel={`${m.type === "photo" ? "Photo" : "GIF"} from ${m.mine ? "you" : name}, ${timeOf(m.sentAt)}`} style={[{ width: m.media.w >= m.media.h ? Math.min(272, width * .62) : Math.min(224, width * .54), aspectRatio: Math.max(.6, Math.min(1.9, m.media.w / m.media.h)), borderRadius: 24, overflow: "hidden", backgroundColor: C.pinkSoft }, corners]}><Image source={source(m.media.src)} cachePolicy="memory" contentFit="cover" style={{ flex: 1 }} /></Pressable>
          : m.voice ? <VoicePlayer m={m} name={name} style={corners} onLongPress={menu} />
          : big ? <Pressable {...press} {...actions}><Text accessibilityLabel={`${who}, ${m.text}`} style={{ fontSize: 46, lineHeight: 58 }}>{m.text}</Text></Pressable>
          : <Pressable {...press} {...actions} accessibilityLabel={`${who}, ${timeOf(m.sentAt)}: ${m.text}`} style={[{ borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, overflow: "hidden", backgroundColor: m.mine ? C.pink : C.theirs }, corners]}>{m.mine && <LinearGradient colors={[C.pinkTop, C.pink]} style={StyleSheet.absoluteFill} />}<T>{m.text}</T></Pressable>}
        {burst > 0 && <Burst key={burst} onEnd={() => setBurst(0)} />}
        {m.reactions.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`Reactions: ${m.reactions.map((r) => `${r.emoji} from ${r.mine ? "you" : name}`).join(", ")}`} hitSlop={8} onPress={() => (m.reactions.some((r) => r.mine) ? onReact(null) : menu())} style={{ position: "absolute", bottom: -18, [m.mine ? "right" : "left"]: 8, height: 28, flexDirection: "row", alignItems: "center", gap: 2, borderRadius: 14, backgroundColor: C.paper, paddingHorizontal: 8, ...SHADOW, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } }}>{[...new Set(m.reactions.map((r) => r.emoji))].map((e) => <Text key={e} style={{ fontSize: 14 }}>{e}</Text>)}{m.reactions.length > 1 && m.reactions[0].emoji === m.reactions[1].emoji && <T w={600} size={12}>2</T>}</Pressable>}
      </View></Animated.View></GestureDetector></View>;
}

export function MessageMenu({ m, box, onClose, onReact, onReply, onUnsend, onCopy }: { m: ChatMessage; box: Box; onClose: () => void; onReact: (e: string | null) => void; onReply: () => void; onUnsend: () => void; onCopy: () => void }) {
  const [all, setAll] = useState(false), [h, setH] = useState(260), { width, height } = useWindowDimensions(), i = useSafeAreaInsets(), mine = m.reactions.find((r) => r.mine)?.emoji, w = Math.min(320, width - 16);
  const left = Math.max(8, Math.min(m.mine ? box.x + box.w - w : box.x, width - w - 8)), top = Math.max(i.top + 8, Math.min(box.y - 64, height - i.bottom - h - 8)), act = (fn: () => void) => () => { fn(); onClose(); };
  const row = (label: string, Icon: typeof Copy, fn: () => void, color: string = C.ink) => <Pressable accessibilityRole="button" onPress={act(fn)} style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, backgroundColor: pressed ? C.pinkSoft : C.paper })}><T w={500} color={color}>{label}</T><Icon size={20} color={color} /></Pressable>;
  return <Portal onBack={onClose}><Animated.View entering={FadeIn.duration(120)} style={StyleSheet.absoluteFill}><Pressable accessibilityLabel="Close message options" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,.25)" }]} /></Animated.View>
    <Animated.View entering={ZoomIn.duration(150)} onLayout={(e) => setH(e.nativeEvent.layout.height)} style={{ position: "absolute", left, top, width: w, gap: 8 }}>
      {all ? <View style={{ height: Math.min(384, height * .6), borderRadius: 28, backgroundColor: C.paper, paddingTop: 12, overflow: "hidden" }}><EmojiPicker onPick={(e) => { onReact(e); onClose(); }} /></View> : <>
        <View style={{ flexDirection: "row", justifyContent: "space-between", borderRadius: 99, backgroundColor: C.paper, padding: 6, ...SHADOW }}>{QUICK.map((e) => <Pressable key={e} accessibilityRole="button" accessibilityLabel={`React ${e}`} accessibilityState={{ selected: mine === e }} onPress={act(() => onReact(mine === e ? null : e))} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: mine === e || pressed ? C.pinkMid : undefined })}><Text allowFontScaling={false} style={{ fontSize: 24 }}>{e}</Text></Pressable>)}<IconBtn size={40} label="More emoji" onPress={() => setAll(true)} style={{ backgroundColor: C.pinkSoft }}><Plus size={20} color={C.ink} /></IconBtn></View>
        <View style={{ borderRadius: 24, backgroundColor: C.paper, paddingVertical: 4, overflow: "hidden" }}><T size={14} color={C.mute} style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 }}>{timeOf(m.sentAt)}</T>{row("Reply", Reply, onReply)}{m.type === "text" && row("Copy", Copy, onCopy)}{m.mine && row("Unsend", Trash2, onUnsend, C.pinkDeep)}</View></>}</Animated.View></Portal>;
}
export function PhotoViewer({ src, onClose }: { src: string; onClose: () => void }) {
  const i = useSafeAreaInsets();
  return <Portal level={2} onBack={onClose}><Animated.View entering={FadeIn.duration(180)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,.96)" }}><Pressable accessibilityLabel="Photo. Tap to close" onPress={onClose} style={{ flex: 1, padding: 8 }}><Image source={source(src)} cachePolicy="memory" contentFit="contain" style={{ flex: 1 }} /></Pressable><IconBtn label="Close photo" onPress={onClose} style={{ position: "absolute", right: 16, top: i.top + 12, backgroundColor: "rgba(0,0,0,.7)" }}><X color={C.paper} /></IconBtn></Animated.View></Portal>;
}
