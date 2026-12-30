import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check, ChevronDown, CircleAlert, X } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, withRepeat, withSequence, withTiming, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiFailure, photoPath, source } from "@/lib/api";
import { C, F, SHADOW, WIDE } from "@/lib/theme";
import { Mark } from "./mark";
import { Portal } from "./portal";

export function T({ w = 400, size = 16, color = C.ink, style, center, ...p }: TextProps & { w?: keyof typeof F; size?: number; color?: string; center?: boolean }) {
  return <Text {...p} style={[{ fontFamily: F[w], fontSize: size, lineHeight: size * (size > 22 ? 1.2 : 1.45), color }, center && { textAlign: "center" }, style as TextStyle]} />;
}
export const H = ({ size = 30, w = "d700", style, ...p }: React.ComponentProps<typeof T>) => <T accessibilityRole="header" w={w} size={size} {...p} style={[{ lineHeight: size * 1.16, letterSpacing: -size * .03 }, style]} />;
export const Row = ({ style, gap = 12, ...p }: React.ComponentProps<typeof View> & { gap?: number }) => <View {...p} style={[{ flexDirection: "row", alignItems: "center", gap }, style]} />;

const TONES = { pink: { bg: [C.pinkTop, C.pink], fg: C.ink }, black: { bg: ["#3b2e35", "#000"], fg: C.paper }, line: { bg: null, fg: C.ink }, white: { bg: [C.paper, C.paper], fg: C.ink } } as const;
export function Btn({ children, onPress, tone = "black", busy, disabled, small, icon, label, style }: { children: React.ReactNode; onPress: () => void; tone?: keyof typeof TONES; busy?: boolean; disabled?: boolean; small?: boolean; icon?: React.ReactNode; label?: string; style?: StyleProp<ViewStyle> }) {
  const t = TONES[tone], off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress} hitSlop={small ? 4 : 0}
      style={({ pressed }) => [s.btn, small && s.btnSmall, !t.bg && s.btnLine, { opacity: off ? .5 : 1, transform: [{ scale: pressed ? .96 : 1 }] }, style]}>
      {t.bg && <LinearGradient colors={t.bg as unknown as [string, string]} locations={[0, .7]} style={[StyleSheet.absoluteFill, { borderRadius: 99 }]} />}
      {busy && <Mark loading w={24} />}{icon && <View>{icon}</View>}<T w={600} size={small ? 14.5 : 16} color={t.fg} numberOfLines={1}>{children}</T>
    </Pressable>
  );
}
export const Link = ({ children, onPress, disabled }: { children: string; onPress: () => void; disabled?: boolean }) => <Pressable accessibilityRole="link" disabled={disabled} hitSlop={10} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? .6 : 1 })}><T w={600} style={{ textDecorationLine: "underline", textDecorationColor: C.pink }}>{children}</T></Pressable>;
export const IconBtn = ({ children, label, onPress, size = 48, disabled, style, state }: { children: React.ReactNode; label: string; onPress: () => void; size?: number; disabled?: boolean; style?: StyleProp<ViewStyle>; state?: { expanded?: boolean; selected?: boolean } }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, ...state }} disabled={disabled} onPress={onPress} hitSlop={size < 44 ? (44 - size) / 2 : 0} style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", opacity: disabled ? .4 : 1, transform: [{ scale: pressed ? .9 : 1 }] }, style]}>{children}</Pressable>
);

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
  return <View><T w={600} style={{ marginBottom: 6 }}>{label}</T>{children}{(error || hint) && <T size={14} w={error ? 500 : 400} color={error ? C.pinkDeep : C.mute} style={{ marginTop: 6 }} accessibilityLiveRegion={error ? "polite" : "none"}>{error || hint}</T>}</View>;
}
export function Input({ invalid, code, style, ...p }: TextInputProps & { invalid?: boolean; code?: boolean }) {
  const [on, setOn] = useState(false);
  return <TextInput placeholderTextColor={code ? C.line : C.mute} cursorColor={C.pink} selectionColor={C.pinkMid} {...p} {...(code ? { keyboardType: "number-pad", autoComplete: "one-time-code", textContentType: "oneTimeCode", maxLength: 6, placeholder: "000000" } : {})}
    onFocus={(e) => { setOn(true); p.onFocus?.(e); }} onBlur={(e) => { setOn(false); p.onBlur?.(e); }}
    style={[s.field, { borderColor: invalid ? C.pinkDeep : on ? C.ink : C.line }, code && { textAlign: "center", fontFamily: F.d700, fontSize: 28, letterSpacing: 10 }, p.multiline && { minHeight: 120, textAlignVertical: "top", paddingTop: 12 }, style]} />;
}
export const Email = (p: TextInputProps) => <Input accessibilityLabel="Work email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" {...p} />;
export const Password = ({ fresh, ...p }: TextInputProps & { fresh?: boolean }) => <Input accessibilityLabel="Password" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={fresh ? "new-password" : "current-password"} textContentType={fresh ? "newPassword" : "password"} {...p} />;

export const Alert = ({ children }: { children: string }) => <Row gap={12} accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ alignItems: "flex-start", backgroundColor: C.pinkSoft, borderRadius: 16, padding: 16 }}><CircleAlert size={20} color={C.pinkDeep} style={{ marginTop: 2 }} /><T w={500} color={C.pinkDeep} style={{ flex: 1 }}>{children}</T></Row>;

export function Chips<V extends string>({ label, options, value, onChange, max, bare }: { label: string; options: readonly { id: V; label: string }[]; value: readonly V[]; onChange: (v: V[]) => void; max?: number; bare?: boolean }) {
  return <View>{!bare && <T w={600} style={{ marginBottom: 8 }}>{label}</T>}<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{options.map((o) => {
    const on = value.includes(o.id), full = !on && max !== undefined && max > 1 && value.length >= max;
    return <Pressable key={o.id} accessibilityRole={max === 1 ? "radio" : "checkbox"} accessibilityState={{ checked: on, disabled: full }} accessibilityLabel={o.label} disabled={full} onPress={() => onChange(max === 1 ? [o.id] : on ? value.filter((v) => v !== o.id) : [...value, o.id])}
      style={({ pressed }) => [s.chip, on && { backgroundColor: C.ink, borderColor: C.ink }, { opacity: full ? .4 : 1, transform: [{ scale: pressed ? .95 : 1 }] }]}><T w={500} size={15} color={on ? C.paper : C.ink}>{o.label}</T></Pressable>;
  })}</View></View>;
}
export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(checked ? 24 : 0, { duration: 160 }) }] }));
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked, disabled }} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={() => onChange(!checked)} style={{ flexDirection: "row", alignItems: "center", gap: 20, paddingVertical: 8 }}>
    <View style={{ flex: 1 }}><T w={600}>{label}</T>{hint && <T size={14} color={C.mute}>{hint}</T>}</View>
    <View style={{ width: 56, height: 32, borderRadius: 16, padding: 4, backgroundColor: checked ? C.pink : C.off }}><Animated.View style={[{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.paper }, knob]} /></View></Pressable>;
}
/** A list to choose one thing from, like the website's drop-down. */
export function Select({ label, value, placeholder, options, onChange, disabled, invalid }: { label: string; value: string; placeholder: string; options: { id: string; label: string }[]; onChange: (id: string) => void; disabled?: boolean; invalid?: boolean }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())), at = options.findIndex((o) => o.id === value);
  const close = useCallback(() => { setOpen(false); setQ(""); }, []);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${options[at]?.label || placeholder}`} disabled={disabled} onPress={() => setOpen(true)} style={[s.field, { flexDirection: "row", alignItems: "center", opacity: disabled ? .5 : 1, borderColor: invalid ? C.pinkDeep : C.line }]}><T style={{ flex: 1 }} color={at < 0 || !value ? C.mute : C.ink} numberOfLines={1}>{options[at]?.label || placeholder}</T><ChevronDown size={20} color={C.ink} /></Pressable>
    <Dialog open={open} onClose={close} title={label} list>{options.length > 15 && <Input value={q} onChangeText={setQ} placeholder="Search" accessibilityLabel={`Search ${label.toLowerCase()}`} autoCorrect={false} style={{ marginBottom: 8 }} />}
      <FlatList data={shown} keyExtractor={(o) => o.id} keyboardShouldPersistTaps="handled" initialScrollIndex={!q && at > 4 ? at - 3 : 0} getItemLayout={(_, i) => ({ length: 50, offset: 50 * i, index: i })} style={{ flexGrow: 0, flexShrink: 1 }}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityState={{ selected: item.id === value }} onPress={() => { onChange(item.id); close(); }} style={({ pressed }) => ({ height: 50, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, borderRadius: 14, backgroundColor: pressed || item.id === value ? C.pinkSoft : C.paper })}><T style={{ flex: 1 }} w={item.id === value ? 600 : 400} numberOfLines={1}>{item.label}</T>{item.id === value && <Check size={20} color={C.pinkDeep} />}</Pressable>} /></Dialog></>;
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The phone's own date picker. */
export function DateField({ label, value, onChange, invalid }: { label: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const [open, setOpen] = useState(false), [pick, setPick] = useState(new Date(2000, 0, 1));
  if (Platform.OS === "web") return <Input accessibilityLabel={label} placeholder="YYYY-MM-DD" value={value} onChangeText={onChange} invalid={invalid} />;
  const start = value ? new Date(`${value}T12:00:00`) : new Date(2000, 0, 1), range = { minimumDate: new Date(1920, 0, 1), maximumDate: new Date() };
  const show = () => { if (Platform.OS === "android") DateTimePickerAndroid.open({ value: start, mode: "date", ...range, onChange: (e, d) => { if (e.type === "set" && d) onChange(iso(d)); } }); else { setPick(start); setOpen(true); } };
  return <><Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value ? start.toLocaleDateString() : "choose a date"}`} onPress={show} style={[s.field, { justifyContent: "center", borderColor: invalid ? C.pinkDeep : C.line }]}><T color={value ? C.ink : C.mute}>{value ? start.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }) : "Choose a date"}</T></Pressable>
    <Dialog open={open} onClose={() => setOpen(false)} title={label} footer={<Btn style={{ flex: 1 }} onPress={() => { onChange(iso(pick)); setOpen(false); }}>Use this date</Btn>}><DateTimePicker value={pick} mode="date" display="spinner" themeVariant="light" {...range} onChange={(_, d) => d && setPick(d)} /></Dialog></>;
}

/** `list` leaves scrolling to the content. `footer` stays in view under it. */
export function Dialog({ open, ...p }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; list?: boolean }) { return open ? <OpenDialog {...p} /> : null; }
function OpenDialog({ onClose, title, children, footer, list }: { onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; list?: boolean }) {
  const i = useSafeAreaInsets(), { height } = useWindowDimensions(), room = height - i.top - i.bottom - 24;
  return <Portal onBack={onClose}><Animated.View entering={FadeIn.duration(150)} style={{ flex: 1, justifyContent: "center", paddingHorizontal: 12, paddingTop: i.top + 12, paddingBottom: i.bottom + 12 }}>
    <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,.6)" }]} />
    <Animated.View entering={ZoomIn.duration(180)} style={{ maxHeight: room, width: "100%", maxWidth: 544, alignSelf: "center", backgroundColor: C.paper, borderRadius: 28, overflow: "hidden" }}>
      <Row style={{ alignItems: "flex-start", paddingHorizontal: 24, paddingTop: 22, paddingBottom: 12 }}><H size={24} style={{ flex: 1 }}>{title}</H><IconBtn label="Close" size={44} onPress={onClose} style={{ marginTop: -8, marginRight: -12 }}><X size={20} color={C.ink} /></IconBtn></Row>
      {list ? <View style={{ flexShrink: 1, paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View> : <KeyboardAwareScrollView bottomOffset={24} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, paddingTop: 4 }}>{children}</KeyboardAwareScrollView>}
      {footer && <Row style={{ padding: 16, paddingHorizontal: 24, borderTopWidth: 2, borderColor: C.line }}>{footer}</Row>}
    </Animated.View></Animated.View></Portal>;
}

export function Avatar({ photo, name, size = 56, style, radius = size / 2 }: { photo: string | null; name: string; size?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [broken, setBroken] = useState<string | null>(null), path = photoPath(photo), box = [{ width: size, height: size, borderRadius: radius, backgroundColor: C.pinkMid, overflow: "hidden" as const }, style];
  return path && broken !== path ? <View style={box}><Image source={source(path)} cachePolicy="memory" onError={() => setBroken(path)} contentFit="cover" contentPosition={{ left: "50%", top: "30%" }} style={{ width: "100%", height: "100%" }} accessible={false} /></View>
    : <View style={[...box, { alignItems: "center", justifyContent: "center" }]}><T w="d700" size={Math.max(15, size * .3)}>{name.slice(0, 1).toUpperCase()}</T></View>;
}
export const Empty = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => <View style={[WIDE, { maxWidth: 420, alignItems: "center", gap: 16, paddingVertical: 48, paddingHorizontal: 20 }]}><Mark w={112} /><H size={24} center style={{ marginTop: 8 }}>{title}</H><T color={C.mute} center>{children}</T>{action}</View>;
export const Failed = ({ error, retry }: { error: Error; retry: () => void }) => <Empty title="This didn't load" action={<Btn onPress={retry}>Try again</Btn>}>{error.message}</Empty>;
export const Loading = () => <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ flex: 1, minHeight: 240, alignItems: "center", justifyContent: "center" }}><Mark loading w={64} /></View>;
export function Skeleton({ style }: { style: StyleProp<ViewStyle> }) {
  const a = useAnimatedStyle(() => ({ opacity: withRepeat(withSequence(withTiming(.45, { duration: 700 }), withTiming(1, { duration: 700 })), -1) }));
  return <Animated.View style={[{ backgroundColor: C.pinkMid, borderRadius: 16 }, style, a]} />;
}
export const Panel = ({ title, children }: { title?: string; children: React.ReactNode }) => <View style={s.panel}>{title && <H size={24} style={{ marginBottom: 18 }}>{title}</H>}{children}</View>;
/** A scrolling screen that keeps the focused box above the keyboard. */
export function Page({ title, children, top }: { title?: string; children: React.ReactNode; top?: React.ReactNode }) {
  const i = useSafeAreaInsets();
  return <KeyboardAwareScrollView bottomOffset={32} keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={[WIDE, { paddingHorizontal: 16, paddingBottom: i.bottom + 112 }]}>{top}{title && <H w="d800" style={{ marginBottom: 20 }}>{title}</H>}{children}</KeyboardAwareScrollView>;
}

/** Wraps a form action with busy state, a form-level message and per-field messages. */
export function useAction() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<ApiFailure | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); return true; } catch (e) { if (!(e instanceof ApiFailure)) console.warn(e); setError(e instanceof ApiFailure ? e : new ApiFailure("error", "Something went wrong. Try again.", 0)); return false; } finally { setBusy(false); }
  };
  return { busy, error, run, setError, fieldError: (f: string) => (error?.field?.split(".")[0] === f ? error.message : null) };
}

/** A short message at the bottom of the screen. Reachable from anywhere, including dialogs. */
let show: (text: string) => void = () => {};
export const toast = (text: string) => show(text);
export function Toasts() {
  const [list, setList] = useState<{ id: number; text: string }[]>([]), i = useSafeAreaInsets();
  useEffect(() => { show = (text) => { const id = Date.now() + Math.random(); setList((t) => [...t.slice(-1), { id, text }]); setTimeout(() => setList((t) => t.filter((x) => x.id !== id)), 3500); }; return () => { show = () => {}; }; }, []);
  return <Portal level={5}><View pointerEvents="none" style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingBottom: i.bottom + 96 }}>{list.map((t) => <Animated.View key={t.id} layout={LinearTransition} entering={FadeInDown} exiting={FadeOut} accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 12, maxWidth: 448, backgroundColor: C.ink, borderRadius: 28, paddingVertical: 12, paddingLeft: 16, paddingRight: 24 }}><Mark w={28} /><T color={C.paper} style={{ flexShrink: 1 }}>{t.text}</T></Animated.View>)}</View></Portal>;
}

const s = StyleSheet.create({
  btn: { minHeight: 48, paddingHorizontal: 24, borderRadius: 99, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 }, btnSmall: { minHeight: 40, paddingHorizontal: 16 }, btnLine: { borderWidth: 1.5, borderColor: C.ink },
  field: { width: "100%", minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 2, borderRadius: 14, backgroundColor: C.paper, color: C.ink, fontFamily: F[400], fontSize: 16 },
  chip: { minHeight: 44, justifyContent: "center", borderRadius: 99, borderWidth: 2, borderColor: C.line, paddingHorizontal: 16 },
  panel: { backgroundColor: C.paper, borderRadius: 32, padding: 24, marginBottom: 20, ...SHADOW },
});
