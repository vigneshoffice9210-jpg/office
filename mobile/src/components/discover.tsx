import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { SlidersHorizontal, X } from "lucide-react-native";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { FadeIn, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { DEFAULT_PREFERENCES, extrasOn, NO_EXTRAS } from "@shared/filters";
import { waitText, type Quota } from "@shared/quota";
import type { ProfileCard } from "@shared/types";
import { api, timeOf, type ApiFailure } from "@/lib/api";
import { keepQuota, showMatch, useMe } from "@/lib/data";
import { C, SHADOW, WIDE } from "@/lib/theme";
import { FiltersDialog } from "./filters";
import { useMyProfile } from "./forms";
import { Mark } from "./mark";
import { Pass, PassPhoto, PersonDetails, SafetyActions } from "./person";
import { Btn, Empty, Failed, H, IconBtn, Panel, Row, Skeleton, T, toast } from "./ui";

type Action = "like" | "pass";
interface Card { fling: (a: Action) => void }
function SwipeCard({ p, onSwipe, ref }: { p: ProfileCard; onSwipe: (a: Action) => void; ref: Ref<Card> }) {
  const x = useSharedValue(0), y = useSharedValue(0), grow = useSharedValue(0), gone = useSharedValue(false), { width } = useWindowDimensions();
  useEffect(() => { grow.value = withSpring(1, { duration: 420, dampingRatio: .8 }); }, [grow]);
  const done = useCallback((a: Action) => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onSwipe(a); }, [onSwipe]);
  const go = (a: Action) => { "worklet"; if (gone.value) return; gone.value = true; x.value = withTiming((a === "like" ? 1 : -1) * (width + 160), { duration: 260 }, (ok) => { if (ok) scheduleOnRN(done, a); }); };
  useImperativeHandle(ref, () => ({ fling: go }));
  // Moving up or down still scrolls the page, so the details under the card can be reached.
  const pan = Gesture.Pan().activeOffsetX([-12, 12]).failOffsetY([-14, 14]).onUpdate((e) => { if (gone.value) return; x.value = e.translationX; y.value = e.translationY * .25; }).onEnd((e) => { if (Math.abs(e.translationX) > 120 || (Math.abs(e.velocityX) > 650 && e.translationX * e.velocityX > 0)) go(e.translationX > 0 ? "like" : "pass"); else { x.value = withSpring(0); y.value = withSpring(0); } });
  const card = useAnimatedStyle(() => ({ opacity: grow.value, transform: [{ perspective: 1200 }, { translateX: x.value }, { translateY: y.value + (1 - grow.value) * 26 }, { scale: .92 + grow.value * .08 }, { rotate: `${interpolate(x.value, [-300, 300], [-10, 10])}deg` }, { rotateY: `${interpolate(x.value, [-300, 300], [-28, 28], "clamp")}deg` }] }));
  const like = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [30, 130], [0, 1], "clamp"), transform: [{ scale: interpolate(x.value, [30, 130], [1.8, 1], "clamp") }, { rotate: "-14deg" }] })), pass = useAnimatedStyle(() => ({ opacity: interpolate(x.value, [-130, -30], [1, 0], "clamp") }));
  const over = { position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" } as const;
  return <GestureDetector gesture={pan}><Animated.View accessibilityLabel={`${p.displayName}, ${p.age}`} style={[{ position: "absolute", inset: 0 }, card]}><Pass style={{ flex: 1 }}><PassPhoto p={p}>
    <Animated.View pointerEvents="none" style={[over, like]}><Mark w={192} /></Animated.View><Animated.View pointerEvents="none" style={[over, pass]}><View style={{ width: 144, height: 144, borderRadius: 72, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}><X size={80} strokeWidth={3} color={C.ink} /></View></Animated.View>
    <LinearGradient pointerEvents="none" colors={["transparent", "rgba(0,0,0,.8)", "#000"]} locations={[0, .55, 1]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingBottom: 24, paddingTop: 80 }}>{p.outside && <View style={{ alignSelf: "flex-start", borderRadius: 99, backgroundColor: C.paper, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 8 }}><T w={600} size={14}>Outside your filters</T></View>}<H w="d800" size={29} color={C.paper}>{p.displayName}, {p.age}</H><T color="rgba(255,255,255,.85)" style={{ marginTop: 4 }}>{[p.profession, p.city].filter(Boolean).join(" in ")}{p.isDemo && " (example profile)"}</T></LinearGradient></PassPhoto></Pass></Animated.View></GestureDetector>;
}

/** Shown when a free member has used all their likes and passes. */
function Wait({ quota, onReady }: { quota: Quota; onReady: () => void }) {
  const until = +new Date(quota.resetsAt!), [now, setNow] = useState(Date.now), ready = useRef(onReady); ready.current = onReady;
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); if (Date.now() > until) ready.current(); }, 5000); return () => clearInterval(t); }, [until]);
  const at = new Date(until), today = at.toDateString() === new Date(now).toDateString();
  return <Empty title={`That's your ${quota.limit} for now`} action={<><View style={{ borderRadius: 99, backgroundColor: C.pink, paddingHorizontal: 20, paddingVertical: 10 }}><T w="d700" size={18}>{waitText(until - now)} to go</T></View><Row style={{ flexWrap: "wrap", justifyContent: "center" }}><Btn onPress={() => router.push("/plans")}>Get more likes</Btn><Btn tone="line" onPress={() => router.navigate("/chats")}>Go to your chats</Btn></Row></>}>
    You can like or pass on {quota.limit} more people from {timeOf(until)} {today ? "today" : at.toLocaleDateString([], { weekday: "long" })}. You can still chat with your matches.</Empty>;
}

export function Discover() {
  const me = useMe(), mine = useMyProfile(), qc = useQueryClient(), approved = me.data?.moderation === "approved", { height } = useWindowDimensions(), i = useSafeAreaInsets();
  const quota = useQuery<Quota | null>({ queryKey: ["quota"], queryFn: () => api("/swipes"), enabled: approved, refetchInterval: (s) => (s.state.data?.left === 0 ? 60_000 : false) }), locked = quota.data?.left === 0;
  const q = useInfiniteQuery({ queryKey: ["discover"], queryFn: ({ pageParam }) => api<{ profiles: ProfileCard[]; cursor: string | null }>(`/discovery${pageParam ? `?cursor=${pageParam}` : ""}`), initialPageParam: null as string | null, getNextPageParam: (l) => l.cursor, enabled: approved && !quota.isPending && !locked, staleTime: Infinity, refetchOnWindowFocus: false });
  const [done, setDone] = useState<Set<string>>(new Set()), [filters, setFilters] = useState(false), card = useRef<Card>(null), page = useRef<ScrollViewInstance>(null);
  const deck = (q.data?.pages.flatMap((p) => p.profiles) ?? []).filter((p) => !done.has(p.id)), top = deck[0], { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  useEffect(() => { if (q.data && deck.length < 4 && hasNextPage && !isFetchingNextPage) void fetchNextPage(); }, [q.data, deck.length, hasNextPage, isFetchingNextPage, fetchNextPage]);
  // The card leaves at once; if saving fails it comes back.
  const act = useCallback((p: ProfileCard, action: Action) => {
    setDone((d) => new Set(d).add(p.id)); page.current?.scrollTo({ y: 0, animated: false });
    api("/swipes", { body: { profileId: p.id, action } }).then((r) => { keepQuota(qc, r.quota); if (r.matched) { showMatch(r); void qc.invalidateQueries({ queryKey: ["chats"] }); } if (action === "like" || r.matched) void qc.invalidateQueries({ queryKey: ["likes"] }); })
      .catch((e: ApiFailure) => { toast(e.message); if (e.code === "swipe_limit") void qc.invalidateQueries({ queryKey: ["quota"] }); if (e.status !== 404) setDone((d) => { const n = new Set(d); n.delete(p.id); return n; }); });
  }, [qc]);
  const restart = useCallback(() => { setDone(new Set()); void qc.resetQueries({ queryKey: ["discover"] }); }, [qc]);
  // A new batch starts with a fresh deck, so anyone who joined meanwhile comes first.
  const wasLocked = useRef(false); useEffect(() => { if (wasLocked.current && !locked) restart(); wasLocked.current = locked; }, [locked, restart]);
  const prefs = mine.data?.preferences ?? DEFAULT_PREFERENCES, extras = extrasOn(prefs);
  const clear = () => api("/preferences", { method: "PATCH", body: { ...prefs, ...NO_EXTRAS } }).then(async () => { await qc.invalidateQueries({ queryKey: ["profile"] }); restart(); }).catch((e: ApiFailure) => toast(e.message));

  const tall = Math.max(340, Math.min(640, height - i.top - Math.max(12, i.bottom) - 344)), body = () => {
    if (me.data && !approved) return me.data.moderation === "rejected" ? <Empty title="Your profile needs a change" action={<Btn onPress={() => router.navigate("/profile")}>Edit my profile</Btn>}>{me.data.moderationNote}</Empty> : <Empty title="Your profile is being checked" action={<Btn onPress={() => router.navigate("/profile")}>See my profile</Btn>}>A person looks at every new profile before it goes live. We'll notify you here when it's approved.</Empty>;
    if (q.error || quota.error) return <Failed error={(q.error ?? quota.error)!} retry={() => { void quota.refetch(); if (q.error) void q.refetch(); }} />;
    if (locked) return <Wait quota={quota.data!} onReady={() => quota.refetch()} />;
    if (q.isPending || (!top && (hasNextPage || isFetchingNextPage))) return <Skeleton style={{ height: tall, borderRadius: 30 }} />;
    if (!top) return <Empty title={extras ? "No one else fits your filters" : "That's everyone for now"} action={<Row style={{ flexWrap: "wrap", justifyContent: "center" }}><Btn onPress={() => setFilters(true)}>Change filters</Btn>{extras > 0 ? <Btn tone="line" onPress={clear}>{`Clear ${extras === 1 ? "1 filter" : `${extras} filters`}`}</Btn> : <Btn tone="line" onPress={restart}>Look again</Btn>}</Row>}>{extras ? "Clear a few to see more people, or check back later." : "Try a wider age range or more places."} New people join every week.</Empty>;
    return <><View style={{ height: tall }}>{deck[2] && <Pass style={{ position: "absolute", inset: 0, opacity: .6, transform: [{ translateY: 32 }, { scale: .86 }] }} />}{deck[1] && <Pass style={{ position: "absolute", inset: 0, transform: [{ translateY: 16 }, { scale: .93 }] }}><PassPhoto p={{ ...deck[1], photos: deck[1].photos.slice(0, 1) }} /></Pass>}<SwipeCard key={top.id} ref={card} p={top} onSwipe={(a) => act(top, a)} /></View>
      <Row gap={20} style={{ justifyContent: "center", marginTop: 26 }}><IconBtn size={72} label={`Pass on ${top.displayName}`} onPress={() => card.current?.fling("pass")} style={{ backgroundColor: C.paper, ...SHADOW }}><X size={32} color={C.ink} /></IconBtn>
        <Pressable accessibilityRole="button" accessibilityLabel={`Like ${top.displayName}`} onPress={() => card.current?.fling("like")} style={({ pressed }) => ({ width: 88, height: 88, borderRadius: 44, transform: [{ scale: pressed ? .9 : 1 }], ...SHADOW, shadowColor: C.pink, shadowOpacity: .5 })}><LinearGradient colors={[C.pinkTop, C.pink]} locations={[0, .7]} style={{ flex: 1, borderRadius: 44, alignItems: "center", justifyContent: "center" }}><Mark w={44} /></LinearGradient></Pressable></Row>
      <Animated.View key={top.id} entering={FadeIn.duration(150)} style={{ marginTop: 32 }}><Panel><PersonDetails p={top} /><Row gap={24} style={{ marginTop: 32, borderTopWidth: 2, borderColor: C.line, paddingTop: 20 }}><SafetyActions person={top} onGone={() => setDone((d) => new Set(d).add(top.id))} /></Row></Panel></Animated.View></>;
  };
  return <ScrollView ref={page} style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={[WIDE, { maxWidth: 480, paddingHorizontal: 16, paddingBottom: i.bottom + 100 }]}>
    <Row style={{ justifyContent: "space-between", marginBottom: 16 }}><View style={{ flex: 1 }}><H w="d800">Discover</H>{quota.data && !locked && <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push("/plans")}><T size={14} w={500} color={C.mute} style={{ textDecorationLine: "underline", textDecorationColor: C.pink, marginTop: 2 }}>{quota.data.left} of {quota.data.limit} left{quota.data.left <= 5 ? `, then wait ${waitText(quota.data.hours * 3_600_000)}` : ""}</T></Pressable>}</View>
      {approved && <Btn small tone="line" label={extras ? `Filters, ${extras} on` : "Filters"} onPress={() => setFilters(true)} icon={<SlidersHorizontal size={16} color={C.ink} />}>{extras ? `Filters (${extras})` : "Filters"}</Btn>}</Row>{body()}
    <FiltersDialog open={filters} onClose={() => setFilters(false)} initial={mine.data?.preferences ?? null} onSaved={() => { setFilters(false); restart(); }} /></ScrollView>;
}
