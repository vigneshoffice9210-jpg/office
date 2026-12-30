import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { BadgeCheck, EyeOff, Video } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openSite } from "@/lib/data";
import { C, SHADOW, WIDE } from "@/lib/theme";
import { Heart3D, Mark } from "./mark";
import { Btn, H, Link, Row, T } from "./ui";

const PASSES = [{ img: require("../../assets/portraits/3.webp"), x: -.36, y: -.27, r: -8, d: 0 }, { img: require("../../assets/portraits/6.webp"), x: .36, y: -.31, r: 7, d: 1 }, { img: require("../../assets/portraits/11.webp"), x: -.35, y: .29, r: -10, d: 2 }, { img: require("../../assets/portraits/7.webp"), x: .36, y: .27, r: 9, d: 3 }];
function Floating({ p, size }: { p: (typeof PASSES)[number]; size: number }) {
  const t = useSharedValue(0), into = useSharedValue(0), still = useReducedMotion();
  useEffect(() => { into.value = withDelay(300 + p.d * 90, withSpring(1, { duration: 900, dampingRatio: .7 })); if (!still) t.value = withDelay(p.d * 400, withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true)); }, [t, into, still, p.d]);
  const a = useAnimatedStyle(() => ({ opacity: into.value, transform: [{ perspective: 700 }, { translateX: p.x * size * (1.6 - .6 * into.value) }, { translateY: p.y * size - 7 + 14 * t.value }, { rotate: `${p.r}deg` }, { rotateY: `${(p.x < 0 ? 1 : -1) * (22 - 8 * t.value)}deg` }] })), w = size * .235;
  return <Animated.View style={[{ position: "absolute", width: w, borderRadius: w * .13, backgroundColor: C.paper, padding: w * .07, paddingTop: w * .2, ...SHADOW }, a]}><View style={{ position: "absolute", top: w * .08, alignSelf: "center", width: w * .28, height: w * .055, borderRadius: 9, backgroundColor: C.pink }} /><Image source={p.img} contentFit="cover" style={{ width: "100%", aspectRatio: .8, borderRadius: w * .1 }} accessible={false} /></Animated.View>;
}
export function Welcome() {
  const { width, height } = useWindowDimensions(), i = useSafeAreaInsets(), size = Math.min(width, 440, height * .47);
  return <LinearGradient colors={["#fff", "#ffd3e6", "#fff0f6"]} locations={[0, .38, 1]} style={{ flex: 1 }}><ScrollView contentContainerStyle={[WIDE, { flexGrow: 1, paddingHorizontal: 20, paddingTop: i.top + 12, paddingBottom: i.bottom + 20 }]}>
    <Row gap={10}><Mark w={36} /><T w="d700" size={20}>OfficeCrush</T></Row>
    <View style={{ height: size, alignItems: "center", justifyContent: "center" }}>{PASSES.map((p) => <Floating key={p.d} p={p} size={size} />)}<Animated.View entering={FadeIn.duration(500)}><Heart3D size={size * .74} /></Animated.View></View>
    <H w="d800" size={38} center>Where careers meet connections.</H><T size={18} color={C.mute} center style={{ marginTop: 14 }}>Dating for people with a work email. Match with someone outside your office, then chat or call.</T>
    <View style={{ gap: 12, marginTop: 28 }}><Btn tone="pink" onPress={() => router.push("/register")} style={{ minHeight: 54 }}>Join with work email</Btn><Btn tone="line" onPress={() => router.push("/login")} style={{ minHeight: 54 }}>Log in</Btn></View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 20, rowGap: 8, marginTop: 24 }}>{([[BadgeCheck, "Company emails only"], [EyeOff, "Hidden from employers"], [Video, "Voice and video calls"]] as const).map(([Icon, t]) => <Row key={t} gap={7}><Icon size={20} color={C.pink} /><T w={500} size={15}>{t}</T></Row>)}</View>
    <Row gap={20} style={{ justifyContent: "center", flexWrap: "wrap", marginTop: 26 }}><Link onPress={() => openSite("/how-it-works")}>How it works</Link><Link onPress={() => openSite("/safety")}>Safety</Link><Link onPress={() => openSite("/privacy")}>Privacy</Link></Row></ScrollView></LinearGradient>;
}
