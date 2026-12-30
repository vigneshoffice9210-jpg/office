import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react-native";
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, Text, TextInput, View } from "react-native";
import { C, F } from "@/lib/theme";
import { Mark } from "./mark";
import { T } from "./ui";

type E = { emoji: string; name: string; words: string };
type Line = { key: string; title: string } | { key: string; emojis: E[] };
const TABS: Record<string, string> = { "Smileys & Emotion": "😀", "People & Body": "👋", "Animals & Nature": "🐶", "Food & Drink": "🍔", "Travel & Places": "✈️", Activities: "⚽", Objects: "💡", Symbols: "💗" };
const RECENT = "oc:emoji", HEAD = 36, ROW = 46;
const load = async () => {
  const [groups, words] = [require("unicode-emoji-json/data-by-group.json"), require("emojilib/dist/emoji-en-US.json")];
  const recent: string[] = JSON.parse((await AsyncStorage.getItem(RECENT).catch(() => null)) ?? "[]");
  return { recent, groups: (groups as any[]).filter((g) => TABS[g.name]).map((g) => ({ name: g.name as string, emojis: g.emojis.filter((e: any) => Number(e.emoji_version) <= 15).map((e: any): E => ({ emoji: e.emoji, name: e.name, words: `${e.name} ${(words[e.emoji] ?? []).join(" ")}`.replace(/_/g, " ").toLowerCase() })) as E[] })) };
};
export const SearchBox = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, marginBottom: 4, borderRadius: 99, backgroundColor: C.pinkSoft, paddingHorizontal: 16 }}><Search size={16} color={C.ink} /><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={label} placeholderTextColor={C.mute} autoCorrect={false} style={{ flex: 1, minHeight: 44, fontFamily: F[400], fontSize: 16, color: C.ink }} /></View>;

const EmojiRow = memo(({ list, w, onPick }: { list: E[]; w: number; onPick: (e: string) => void }) => <View style={{ flexDirection: "row", height: ROW }}>{list.map((e) => <Pressable key={e.emoji} accessibilityRole="button" accessibilityLabel={e.name} onPress={() => onPick(e.emoji)} style={({ pressed }) => ({ width: w, height: ROW, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: pressed ? C.pinkSoft : undefined })}><Text allowFontScaling={false} style={{ fontSize: 27, lineHeight: 36, color: C.ink }}>{e.emoji}</Text></Pressable>)}</View>);

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [q, setQ] = useState(""), find = useDeferredValue(q.trim().toLowerCase()), [w, setW] = useState(0), list = useRef<FlatList<Line>>(null), { data, refetch } = useQuery({ queryKey: ["emoji"], staleTime: Infinity, gcTime: Infinity, queryFn: load });
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const pick = useMemo(() => (emoji: string) => { pickRef.current(emoji); void AsyncStorage.getItem(RECENT).then((x) => AsyncStorage.setItem(RECENT, JSON.stringify([emoji, ...(JSON.parse(x ?? "[]") as string[]).filter((y) => y !== emoji)].slice(0, 24)))).catch(() => {}); }, []);
  useEffect(() => () => { void refetch(); }, [refetch]); // so the next opening shows what was just used
  const cols = Math.max(6, Math.floor(w / 44)), { lines, starts, at } = useMemo(() => {
    const lines: Line[] = [], starts: Record<string, number> = {}, at: number[] = [0]; if (!data || !w) return { lines, starts, at };
    const add = (title: string, emojis: E[]) => { starts[title] = lines.length; lines.push({ key: title, title }); at.push(at[at.length - 1] + HEAD); for (let i = 0; i < emojis.length; i += cols) { lines.push({ key: `${title}${i}`, emojis: emojis.slice(i, i + cols) }); at.push(at[at.length - 1] + ROW); } };
    if (find) { const hit = data.groups.flatMap((g) => g.emojis).filter((e) => ` ${e.words}`.includes(` ${find}`)); add(hit.length ? "Results" : "No emoji found", hit); }
    else { if (data.recent.length) add("Recent", data.recent.map((emoji) => ({ emoji, name: emoji, words: "" }))); data.groups.forEach((g) => add(g.name, g.emojis)); }
    return { lines, starts, at };
  }, [data, find, cols, w]);
  return <View style={{ flex: 1 }}><SearchBox label="Search emoji" value={q} onChange={setQ} />
    <View style={{ flex: 1, marginHorizontal: 12 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{!data ? <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Mark loading w={56} /></View> : <FlatList ref={list} data={lines} keyExtractor={(l) => l.key} keyboardShouldPersistTaps="handled" initialNumToRender={9} windowSize={7} getItemLayout={(_, i) => ({ index: i, offset: at[i], length: at[i + 1] - at[i] })}
      renderItem={({ item }) => ("title" in item ? <T w={600} size={14} color={C.mute} style={{ height: HEAD, paddingTop: 12, paddingLeft: 4 }}>{item.title}</T> : <EmojiRow list={item.emojis} w={w / cols} onPick={pick} />)} />}</View>
    {!find && <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 8, paddingVertical: 4 }}>{Object.entries(TABS).map(([n, e]) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n} onPress={() => { if (starts[n] !== undefined) list.current?.scrollToIndex({ index: starts[n], animated: false }); }} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}><Text allowFontScaling={false} style={{ fontSize: 20 }}>{e}</Text></Pressable>)}</View>}</View>;
}
/** True for messages that are only a few emoji, which are shown large. */
export function onlyEmoji(text: string) {
  const c = [...text.replace(/\s/g, "")]; let face = false;
  if (!c.length || c.length > 14) return false;
  return c.every((x) => { const n = x.codePointAt(0)!; if ((n >= 0x1f000 && n <= 0x1faff && !(n >= 0x1f3fb && n <= 0x1f3ff)) || (n >= 0x2190 && n <= 0x2bff) || n === 0x203c || n === 0x2049 || n === 0x3030) return (face = true); return n === 0x200d || n === 0xfe0f || (n >= 0x1f3fb && n <= 0x1f3ff); }) && face;
}
