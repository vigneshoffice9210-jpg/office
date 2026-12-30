import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { DEFAULT_PREFERENCES, DETAILS, extrasOn, HEIGHT, heightLabel, NO_EXTRAS } from "@shared/filters";
import { COUNTRY_CODES, countryName, GENDERS, INTENTIONS, INTERESTS, LANGUAGES, MAX_PHOTOS } from "@shared/options";
import type { Preferences } from "@shared/types";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { Alert, Btn, Chips, Dialog, H, Row, Select, Switch, T, toast, useAction } from "./ui";

type Opt = { id: string; label: string };
const asOptions = (l: readonly string[]) => l.map((x) => ({ id: x, label: x }));
type Span = [number, number];

function Range({ label, names, min, max, value, show, onChange }: { label: string; names: [string, string]; min: number; max: number; value: Span; show: (v: Span) => string; onChange: (v: Span) => void }) {
  const [w, setW] = useState(0), now = useRef({ value, onChange, w, from: 0 }); Object.assign(now.current, { value, onChange, w });
  const room = Math.max(1, w - 28), at = (v: number) => ((v - min) / (max - min)) * room;
  const move = (i: 0 | 1, to: number) => { const [lo, hi] = now.current.value, n = Math.max(min, Math.min(max, Math.round(to))), v: Span = i ? [lo, Math.max(n, lo)] : [Math.min(n, hi), hi]; if (v[i] !== now.current.value[i]) now.current.onChange(v); };
  const thumb = (i: 0 | 1) => {
    const drag = Gesture.Pan().runOnJS(true).activeOffsetX([-3, 3]).failOffsetY([-14, 14]).hitSlop(10).onStart(() => { now.current.from = now.current.value[i]; }).onUpdate((e) => move(i, now.current.from + (e.translationX / Math.max(1, now.current.w - 28)) * (max - min)));
    return <GestureDetector gesture={drag}><View accessible accessibilityRole="adjustable" accessibilityLabel={names[i]} accessibilityValue={{ min, max, now: value[i] }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => move(i, value[i] + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
      style={{ position: "absolute", top: 8, left: at(value[i]), width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, zIndex: i === 0 && at(value[0]) > room / 2 ? 2 : 1 }} /></GestureDetector>;
  };
  return <View><Row style={{ justifyContent: "space-between", marginBottom: 6 }}><T w={600}>{label}</T><T w={600} style={{ fontVariant: ["tabular-nums"] }}>{show(value)}</T></Row>
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 44 }}><View style={{ position: "absolute", top: 19, left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: C.line }} /><View style={{ position: "absolute", top: 19, left: 14 + at(value[0]), width: at(value[1]) - at(value[0]), height: 6, backgroundColor: C.pink }} />{w > 0 && <>{thumb(0)}{thumb(1)}</>}</View></View>;
}
function Fold({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <View style={{ borderTopWidth: 2, borderColor: C.line }}><Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value || "Any"}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12 }}>
    <T w={600}>{label}</T><T w={value ? 600 : 400} color={value ? C.pinkDeep : C.mute} numberOfLines={1} style={{ flex: 1, textAlign: "right" }}>{value || "Any"}</T><ChevronDown size={20} color={C.ink} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} /></Pressable>{open && <View style={{ paddingBottom: 20 }}>{children}</View>}</View>;
}
function Pick({ label, options, value, onChange }: { label: string; options: readonly Opt[]; value: string[]; onChange: (v: string[]) => void }) {
  const names = value.map((v) => options.find((o) => o.id === v)?.label ?? v);
  return <Fold label={label} value={names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(", ")}><Chips bare label={label} options={options} value={value} onChange={onChange} /></Fold>;
}

function usePreferences(initial: Preferences | null, full: boolean | undefined, onSaved: () => void) {
  const [f, setF] = useState<Preferences>(initial ?? DEFAULT_PREFERENCES), { busy, error, run } = useAction(), qc = useQueryClient();
  useEffect(() => { if (initial) setF(initial); }, [initial]);
  const save = () => run(async () => { await api("/preferences", { method: "PATCH", body: f }); await Promise.all(["profile", "me"].map((k) => qc.invalidateQueries({ queryKey: [k] }))); if (initial) toast(full ? "Filters saved" : "Preferences saved"); onSaved(); });
  return { f, put: (p: Partial<Preferences>) => setF((x) => ({ ...x, ...p })), busy, error, save, count: extrasOn(f) };
}
type Form = ReturnType<typeof usePreferences>;
function Fields({ f, put, error, full }: Form & { full?: boolean }) {
  return <View style={{ gap: 28 }}>
    <Chips label="I'd like to meet" options={GENDERS.map((g) => ({ id: g.id as string, label: { woman: "Women", man: "Men", nonbinary: "Non-binary people", other: "People of other identities" }[g.id] }))} value={f.genders} onChange={(genders) => put({ genders })} />
    <Range label="Age" names={["Youngest age", "Oldest age"]} min={18} max={99} value={[f.minAge, f.maxAge]} show={([a, b]) => `${a} to ${b}`} onChange={([minAge, maxAge]) => put({ minAge, maxAge })} />
    <View style={{ gap: 12 }}><Chips label="Where" options={[{ id: "anywhere", label: "Anywhere" }, { id: "country", label: "My country" }, { id: "city", label: "My city" }, { id: "choose", label: "Choose countries" }]} value={[f.scope]} onChange={(v) => put({ scope: v[0] as Preferences["scope"] })} max={1} />
      {f.scope === "choose" && <><Select label="Add a country" value="" placeholder={f.countries.length >= 10 ? "That's the most you can add" : "Add a country"} disabled={f.countries.length >= 10} options={COUNTRY_CODES.filter((c) => !f.countries.includes(c)).map((c) => ({ id: c, label: countryName(c) }))} onChange={(c) => put({ countries: [...f.countries, c] })} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{f.countries.map((c) => <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Remove ${countryName(c)}`} onPress={() => put({ countries: f.countries.filter((x) => x !== c) })} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 99, backgroundColor: C.ink, paddingHorizontal: 16 }}><T w={500} color={C.paper}>{countryName(c)}</T><X size={16} color={C.paper} /></Pressable>)}</View></>}</View>
    <Switch label="Include people on my email domain" hint="When this is off, you and your colleagues don't see each other." checked={f.includeOwnCompany} onChange={(includeOwnCompany) => put({ includeOwnCompany })} />
    {full && <View><H size={20}>More filters</H><T color={C.mute} style={{ marginTop: 4, marginBottom: 16 }}>Pick as many as you like. Someone who left a detail blank won't fit a filter on it.</T>
      <Pick label="Looking for" options={INTENTIONS} value={f.intentions} onChange={(intentions) => put({ intentions })} />
      <Pick label="Interests" options={asOptions(INTERESTS)} value={f.interests} onChange={(interests) => put({ interests })} />
      <Pick label="Languages" options={asOptions(LANGUAGES)} value={f.languages} onChange={(languages) => put({ languages })} />
      <Fold label="Height" value={f.minHeight && f.maxHeight ? `${f.minHeight} to ${f.maxHeight} cm` : f.minHeight ? `${f.minHeight} cm or taller` : f.maxHeight ? `${f.maxHeight} cm or shorter` : ""}>
        <Range label="Between" names={["Shortest height", "Tallest height"]} min={HEIGHT.min} max={HEIGHT.max} value={[f.minHeight ?? HEIGHT.min, f.maxHeight ?? HEIGHT.max]} show={([a, b]) => a === HEIGHT.min && b === HEIGHT.max ? "Any" : `${a === HEIGHT.min ? "Any" : heightLabel(a)} to ${b === HEIGHT.max ? "any" : heightLabel(b)}`} onChange={([a, b]) => put({ minHeight: a === HEIGHT.min ? null : a, maxHeight: b === HEIGHT.max ? null : b })} /></Fold>
      {DETAILS.map((d) => <Pick key={d.id} label={d.label} options={d.options} value={f.details[d.id] ?? []} onChange={(v) => put({ details: { ...f.details, [d.id]: v } })} />)}
      <Fold label="Photos" value={f.minPhotos > 1 ? `At least ${f.minPhotos}` : ""}><Chips bare label="Photos" options={Array.from({ length: MAX_PHOTOS }, (_, i) => ({ id: String(i + 1), label: i ? `At least ${i + 1}` : "Any" }))} value={[String(f.minPhotos)]} onChange={(v) => put({ minPhotos: Number(v[0]) })} max={1} /></Fold>
      <View style={{ gap: 4, borderTopWidth: 2, borderColor: C.line, paddingTop: 12 }}><Switch label="Has written a bio" checked={f.hasBio} onChange={(hasBio) => put({ hasBio })} /><Switch label="Active in the last week" checked={f.activeWeek} onChange={(activeWeek) => put({ activeWeek })} /><Switch label="Joined in the last month" checked={f.newMembers} onChange={(newMembers) => put({ newMembers })} />
        <Switch label="Show more people if I run out" hint="Once everyone who fits has been shown, you'll see others too. Who you'd like to meet, age and place always apply." checked={f.widen} onChange={(widen) => put({ widen })} /></View></View>}
    {error && <Alert>{error.message}</Alert>}</View>;
}
const Buttons = ({ form, action, full, wide }: { form: Form; action: string; full?: boolean; wide?: boolean }) => { const st = wide ? { flex: 1, paddingHorizontal: 12 } : undefined; return <><Btn style={st} busy={form.busy} onPress={form.save}>{action}</Btn>{full && form.count > 0 && <Btn style={st} tone="line" onPress={() => form.put(NO_EXTRAS)}>{`Clear ${form.count === 1 ? "1 filter" : `${form.count} filters`}`}</Btn>}</>; };

/** The basics are used at sign-up; `full` adds the optional filters. */
export function PreferencesForm({ initial, action, onSaved, full }: { initial: Preferences | null; action: string; onSaved: () => void; full?: boolean }) {
  const form = usePreferences(initial, full, onSaved);
  return <><Fields {...form} full={full} /><Row style={{ flexWrap: "wrap", marginTop: 28 }}><Buttons form={form} action={action} full={full} /></Row></>;
}
export function FiltersDialog({ open, ...p }: { open: boolean; initial: Preferences | null; onClose: () => void; onSaved: () => void }) { return open ? <OpenFilters {...p} /> : null; }
function OpenFilters({ initial, onClose, onSaved }: { initial: Preferences | null; onClose: () => void; onSaved: () => void }) {
  const form = usePreferences(initial, true, onSaved);
  return <Dialog open onClose={onClose} title="Filters" footer={<Buttons form={form} action="Show people" full wide />}><Fields {...form} full /></Dialog>;
}
