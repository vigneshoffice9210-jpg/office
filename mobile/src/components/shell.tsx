import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { ArrowLeft, Bell, Heart, MessageCircle, Settings, SquareUser } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import type { Me } from "@shared/types";
import { api, whenOf } from "@/lib/api";
import { useChats, useLikes, useMe, type MatchInfo } from "@/lib/data";
import { C, WIDE } from "@/lib/theme";
import { Heart3D, Mark } from "./mark";
import { Portal } from "./portal";
import { Avatar, Btn, Dialog, H, IconBtn, Row, T } from "./ui";

export const Glow = ({ from = "#ff8abb", to = C.pink, cx = "50%", cy = "38%", r = "60%" }: { from?: string; to?: string; cx?: string; cy?: string; r?: string }) => <Svg style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%"><Defs><RadialGradient id="glow" cx={cx} cy={cy} r={r}><Stop offset="0" stopColor={from} /><Stop offset="1" stopColor={to} /></RadialGradient></Defs><Rect width="100%" height="100%" fill={to} /><Rect width="100%" height="100%" fill="url(#glow)" /></Svg>;

/** The match moment: both passes swing in, and the 3D heart closes between them. */
export function MatchOverlay({ match, me, onClose }: { match: MatchInfo; me: Me; onClose: () => void }) {
  const { width } = useWindowDimensions(), t = useSharedValue(0), h = useSharedValue(0);
  useEffect(() => { t.value = withSpring(1, { duration: 900, dampingRatio: .65 }); h.value = withDelay(420, withSpring(1, { duration: 800, dampingRatio: .5 })); }, [t, h]);
  const swing = (s: 1 | -1) => () => { "worklet"; const k = 1 - t.value; return { transform: [{ perspective: 1200 }, { translateX: s * k * width * .9 }, { rotateY: `${-s * (22 + k * 98)}deg` }, { rotate: `${s * (5 + k * 15)}deg` }] }; };
  const a = useAnimatedStyle(swing(-1)), b = useAnimatedStyle(swing(1)), beat = useAnimatedStyle(() => ({ transform: [{ scale: h.value }] })), w = Math.min(160, width * .4);
  const card = { borderWidth: 6, borderColor: C.paper, height: w * 1.4 };
  return <Portal level={3} onBack={onClose}><Animated.View entering={FadeIn.duration(300).easing(Easing.out(Easing.quad))} accessibilityLabel={`You matched with ${match.name}`} style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 28 }}><Glow />
    <View style={{ flexDirection: "row", gap: 8, marginBottom: 96 }}><Animated.View style={a}><Avatar photo={me.photo} name={me.displayName} size={w} radius={30} style={card} /></Animated.View><Animated.View style={b}><Avatar photo={match.photo} name={match.name} size={w} radius={30} style={card} /></Animated.View>
      <Animated.View style={[{ position: "absolute", bottom: -110, left: w + 4 - 105 }, beat]}><Heart3D size={210} /></Animated.View></View>
    <H w="d800" size={36} center>You and {match.name} match</H>
    <Row style={{ flexWrap: "wrap", justifyContent: "center" }}><Btn onPress={() => { onClose(); router.push(`/chat/${match.conversationId}`); }}>Say hello</Btn><Btn tone="line" onPress={onClose}>Keep looking</Btn></Row></Animated.View></Portal>;
}

interface Note { id: string; type: string; data: Record<string, string>; read: boolean; at: string }
const noteText = (n: Note) => ({ match: `You matched with ${n.data.name}`, missed_call: `Missed call from ${n.data.name}`, profile_approved: "Your profile is approved. People can see you now.", profile_rejected: `Your profile needs a change: ${n.data.note}`, photo_rejected: "One of your photos wasn't approved." })[n.type] ?? "";
function Notifications() {
  const [open, setOpen] = useState(false), qc = useQueryClient(), { data = [] } = useQuery<Note[]>({ queryKey: ["notifications"], queryFn: () => api("/notifications") }), unread = data.filter((n) => !n.read).length;
  const close = () => { setOpen(false); void qc.invalidateQueries({ queryKey: ["notifications"] }); };
  return <><IconBtn label={unread ? `Notifications, ${unread} new` : "Notifications"} onPress={() => { setOpen(true); if (unread) api("/notifications", { method: "POST" }).catch(() => {}); }}><Bell size={24} color={C.ink} />{unread > 0 && <View style={{ position: "absolute", right: 9, top: 9, width: 14, height: 14, borderRadius: 7, backgroundColor: C.pink, borderWidth: 2, borderColor: C.app }} />}</IconBtn>
    <Dialog open={open} onClose={close} title="Notifications">{data.length ? data.map((n) => <Pressable key={n.id} accessibilityRole="button" onPress={() => { close(); if (n.data.conversationId) router.push(`/chat/${n.data.conversationId}`); else router.navigate("/profile"); }} style={({ pressed }) => ({ flexDirection: "row", gap: 16, paddingVertical: 14, paddingHorizontal: 12, marginHorizontal: -12, borderRadius: 16, backgroundColor: pressed ? C.pinkSoft : C.paper })}><T w={n.read ? 400 : 600} style={{ flex: 1 }}>{noteText(n)}</T><T size={14} color={C.mute}>{whenOf(n.at)}</T></Pressable>) : <T color={C.mute}>Matches, missed calls and profile updates will show up here.</T>}</Dialog></>;
}
export function TopBar({ back }: { back?: string }) {
  const i = useSafeAreaInsets();
  return <View style={{ backgroundColor: C.app, paddingTop: i.top }}><View style={[WIDE, { height: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: back ? 6 : 16, paddingRight: 8 }]}>{back ? <Row gap={4} style={{ flex: 1 }}><IconBtn label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings"))}><ArrowLeft color={C.ink} /></IconBtn><H w="d800" size={24} numberOfLines={1}>{back}</H></Row> : <><Mark w={48} /><Notifications /></>}</View></View>;
}

const TABS = [["discover", "Discover", null], ["likes", "Likes", Heart], ["chats", "Chats", MessageCircle], ["profile", "Profile", SquareUser], ["settings", "Settings", Settings]] as const;
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const i = useSafeAreaInsets(), me = useMe(), chats = useChats(me.data?.onboarding === "done"), likes = useLikes(me.data?.moderation === "approved"), [w, setW] = useState(0), at = useSharedValue(state.index);
  useEffect(() => { at.value = withTiming(state.index, { duration: 280, easing: Easing.bezier(.2, .8, .2, 1) }); }, [state.index, at]);
  const pill = useAnimatedStyle(() => ({ width: w / 5, transform: [{ translateX: (at.value * w) / 5 }] })), news: Record<string, number> = { chats: chats.data?.reduce((n, c) => n + c.unread, 0) ?? 0, likes: likes.data?.length ?? 0 };
  return <View accessibilityRole="tablist" style={[WIDE, { position: "absolute", bottom: Math.max(12, i.bottom), left: 0, right: 0, paddingHorizontal: 12, maxWidth: 584, marginHorizontal: "auto" }]} pointerEvents="box-none"><View style={{ backgroundColor: C.ink, borderRadius: 99, padding: 6 }}><View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row" }}>
    <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, borderRadius: 99, backgroundColor: C.pink }, pill]} />
    {TABS.map(([name, label, Icon], k) => { const on = state.index === k, n = news[name] ?? 0; return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={n ? `${label}, ${n} new` : label} accessibilityState={{ selected: on }} onPress={() => { if (!on) navigateToTab(state.routes[k].key); }} style={{ flex: 1, height: 56, alignItems: "center", justifyContent: "center" }}>
      {Icon ? <Icon size={24} color={on ? C.ink : C.paper} /> : <Mark w={32} />}{n > 0 && !on && <View style={{ position: "absolute", top: 9, right: "24%", width: 14, height: 14, borderRadius: 7, backgroundColor: C.pink, borderWidth: 2, borderColor: C.ink }} />}</Pressable>; })}</View></View></View>;
}
