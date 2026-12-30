import { Image } from "expo-image";
import { useEffect, useId } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop } from "react-native-svg";

/** The website's logo drawing (frontend/src/lib/mark.ts): pink and black with a white edge, on every surface. */
const M = { w: 88, h: 74, left: "M22.5 22.5 44 51.5", right: "M65.5 22.5 44 51.5", shineL: "M15 19.5C17 14.5 21 12 25.5 12", shineR: "M58 19.5C60 14.5 64 12 68.5 12" };
const PAD = 6;
function Half({ side, w }: { side: "l" | "r"; w: number }) {
  const id = useId().replace(/[^a-z0-9]/gi, "") + side, l = side === "l", k = w / M.w;
  return (
    <Svg width={(M.w + PAD * 2) * k} height={(M.h + PAD * 2) * k} viewBox={`${-PAD} ${-PAD} ${M.w + PAD * 2} ${M.h + PAD * 2}`}>
      <Defs>
        <ClipPath id={`${id}c`}><Path d={l ? "M-9-9H44V90H-9z" : "M44-9H99V90H44z"} /></ClipPath>
        <LinearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={l ? 10 : 78} y1={0} x2={l ? 50 : 40} y2={74}><Stop offset={0} stopColor={l ? "#ff6cab" : "#4a3a43"} /><Stop offset={1} stopColor={l ? "#ff1f7d" : "#000"} /></LinearGradient>
      </Defs>
      <G clipPath={`url(#${id}c)`}><Path d={l ? M.left : M.right} stroke="#fff" strokeWidth={53} strokeLinecap="round" fill="none" /><Path d={l ? M.left : M.right} stroke={`url(#${id}g)`} strokeWidth={42} strokeLinecap="round" fill="none" /></G>
      <Path d={l ? M.shineL : M.shineR} stroke="#fff" strokeOpacity={.75} strokeWidth={4.5} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
export function Mark({ w = 36, loading = false, style }: { w?: number; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useSharedValue(0), still = useReducedMotion(), k = w / M.w;
  useEffect(() => {
    if (!loading || still) return;
    t.value = withRepeat(withSequence(withTiming(1, { duration: 495, easing: Easing.bezier(.5, 0, .2, 1.4) }), withTiming(0, { duration: 605, easing: Easing.bezier(.5, 0, .2, 1.4) })), -1);
    return () => { cancelAnimation(t); t.value = 0; };
  }, [loading, still, t]);
  const part = (s: 1 | -1) => () => { "worklet"; return { transform: [{ translateX: s * t.value * w * .14 }, { translateY: -t.value * w * .05 }, { rotate: `${s * t.value * 14}deg` }] }; };
  const l = useAnimatedStyle(part(-1)), r = useAnimatedStyle(part(1));
  const box = { position: "absolute" as const, left: -PAD * k, top: -PAD * k };
  return <View style={[{ width: w, height: M.h * k }, style]} accessible={false} importantForAccessibility="no-hide-descendants">
    <Animated.View style={[box, l]}><Half side="l" w={w} /></Animated.View><Animated.View style={[box, r]}><Half side="r" w={w} /></Animated.View></View>;
}
/** The website's 3D heart, filmed from the same scene, so it looks the same without a 3D engine draining the battery. */
export function Heart3D({ size, style }: { size: number; style?: object }) {
  const still = useReducedMotion();
  return <Image source={require("../../assets/heart.webp")} autoplay={!still} style={[{ width: size, height: size }, style]} contentFit="contain" accessible={false} pointerEvents="none" />;
}
