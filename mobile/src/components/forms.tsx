import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { ImagePlus, Star, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import { DETAILS, HEIGHT, heightLabel, type Details } from "@shared/filters";
import { COUNTRY_CODES, countryName, GENDERS, INTENTIONS, INTERESTS, LANGUAGES, MAX_PHOTOS } from "@shared/options";
import type { Preferences, ProfileCard } from "@shared/types";
import { api, attach, photoPath, source } from "@/lib/api";
import { pickPhotos } from "@/lib/photos";
import { C } from "@/lib/theme";
import { Mark } from "./mark";
import { Alert, Btn, Chips, Field, H, IconBtn, Input, Select, T, useAction } from "./ui";

export interface EditableProfile { displayName: string; gender: string; bio: string; profession: string; designation: string; city: string; countryCode: string; languages: string[]; interests: string[]; intention: string; heightCm: number | null; details: Details }
export interface MyProfile { profile: EditableProfile; dob: string; photos: { id: string; status: string }[]; preview: ProfileCard; preferences: Preferences | null }
export const useMyProfile = () => useQuery<MyProfile>({ queryKey: ["profile"], queryFn: () => api("/profiles/me") });
const asOptions = (l: readonly string[]) => l.map((x) => ({ id: x, label: x }));

export function PhotoEditor({ photos }: { photos: MyProfile["photos"] }) {
  const qc = useQueryClient(), { busy, error, run } = useAction();
  const refresh = () => Promise.all(["profile", "me"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  const upload = () => run(async () => { const files = await pickPhotos(MAX_PHOTOS - photos.length); try { for (const f of files) { const form = new FormData(); await attach(form, "photo", f); await api("/profiles/photos", { form }); } } finally { if (files.length) await refresh(); } });
  const cell = { width: "31.3%", aspectRatio: .8, borderRadius: 16 } as const;
  return <View><H size={20}>Photos</H><T color={C.mute} style={{ marginTop: 4 }}>Add up to {MAX_PHOTOS}. A clear photo of your face goes first. Location data is removed from every photo.</T>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: "3%", rowGap: 12, marginTop: 16 }}>{photos.map((p, i) => <View key={p.id} style={[cell, { overflow: "hidden", backgroundColor: C.pinkMid }]}><Image source={source(photoPath(p.id)!)} cachePolicy="memory" contentFit="cover" accessibilityLabel={`Your photo ${i + 1}`} style={{ flex: 1 }} />
      {p.status !== "approved" && <View style={{ position: "absolute", left: 6, top: 6, borderRadius: 99, backgroundColor: C.paper, paddingHorizontal: 9, paddingVertical: 2 }}><T w={600} size={12.5}>{p.status === "pending" ? "In review" : "Not approved"}</T></View>}
      <View style={{ position: "absolute", left: 6, right: 6, bottom: 6, flexDirection: "row", justifyContent: "space-between" }}>{i > 0 && p.status !== "rejected" ? <IconBtn size={40} disabled={busy} label={`Make photo ${i + 1} your main photo`} onPress={() => run(async () => { await api(`/profiles/photos/${p.id}`, { method: "PATCH" }); await refresh(); })} style={{ backgroundColor: C.paper }}><Star size={19} color={C.ink} /></IconBtn> : <View />}
        <IconBtn size={40} disabled={busy} label={`Remove photo ${i + 1}`} onPress={() => run(async () => { await api(`/profiles/photos/${p.id}`, { method: "DELETE" }); await refresh(); })} style={{ backgroundColor: C.paper }}><Trash2 size={19} color={C.ink} /></IconBtn></View></View>)}
      {photos.length < MAX_PHOTOS && <Pressable accessibilityRole="button" accessibilityLabel="Add photo" disabled={busy} onPress={upload} style={({ pressed }) => [cell, { borderWidth: 2, borderStyle: "dashed", borderColor: C.ink, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: pressed ? C.pinkSoft : C.paper }]}>{busy ? <Mark loading w={48} /> : <><ImagePlus size={28} color={C.ink} /><T w={600} size={15}>Add photo</T></>}</Pressable>}</View>{error && <View style={{ marginTop: 16 }}><Alert>{error.message}</Alert></View>}</View>;
}

export function ProfileForm({ data, action, onSaved }: { data: MyProfile; action: string; onSaved: () => void }) {
  const [f, setF] = useState(data.profile), { busy, error, run, setError, fieldError } = useAction(), qc = useQueryClient();
  const put = (p: Partial<EditableProfile>) => { setF((x) => ({ ...x, ...p })); if (error) setError(null); };
  const text = (k: "displayName" | "profession" | "city" | "bio", label: string, max: number, hint?: string, x: TextInputProps = {}) => <Field label={label} hint={hint} error={fieldError(k)}><Input accessibilityLabel={label} maxLength={max} value={f[k]} onChangeText={(v) => put({ [k]: v })} invalid={!!fieldError(k)} {...x} /></Field>;
  const chipError = ["gender", "interests", "languages", "intention"].map(fieldError).find(Boolean), known = ["displayName", "bio", "profession", "designation", "city", "countryCode"].some(fieldError);
  const blank = { id: "", label: "Rather not say" };
  return <View style={{ gap: 32 }}>
    <View style={{ gap: 20 }}>{text("displayName", "First name", 40, undefined, { autoComplete: "given-name", textContentType: "givenName" })}{text("profession", "Profession", 80, "Optional, like nurse or data analyst")}{text("city", "City", 80, "People see your city, never your exact location.", { textContentType: "addressCity" })}
      <Field label="Country" error={fieldError("countryCode")}><Select label="Country" value={f.countryCode} placeholder="Choose a country" invalid={!!fieldError("countryCode")} options={COUNTRY_CODES.map((c) => ({ id: c, label: countryName(c) }))} onChange={(countryCode) => put({ countryCode })} /></Field></View>
    <Chips label="I am a" options={GENDERS} value={[f.gender] as any} onChange={(v) => put({ gender: v[0] })} max={1} />
    <Chips label="I'm looking for" options={INTENTIONS} value={[f.intention] as any} onChange={(v) => put({ intention: v[0] })} max={1} />
    {text("bio", "About you", 500, `${500 - f.bio.length} characters left. What would you talk about over coffee?`, { multiline: true })}
    <Chips label={`Interests, choose 3 to 10 (${f.interests.length} chosen)`} options={asOptions(INTERESTS)} value={f.interests} onChange={(v) => put({ interests: v })} max={10} />
    <Chips label="Languages" options={asOptions(LANGUAGES)} value={f.languages} onChange={(v) => put({ languages: v })} max={8} />
    <View><H size={20}>More about you</H><T color={C.mute} style={{ marginTop: 4, marginBottom: 16 }}>All optional. What you add shows on your profile, and people can filter by it.</T><View style={{ gap: 20 }}>
      <Field label="Height"><Select label="Height" value={f.heightCm ? String(f.heightCm) : ""} placeholder={blank.label} options={[blank, ...Array.from({ length: HEIGHT.highest - HEIGHT.lowest + 1 }, (_, i) => ({ id: String(HEIGHT.lowest + i), label: heightLabel(HEIGHT.lowest + i) }))]} onChange={(v) => put({ heightCm: v ? Number(v) : null })} /></Field>
      {DETAILS.map((d) => <Field key={d.id} label={d.label}><Select label={d.label} value={f.details[d.id] ?? ""} placeholder={blank.label} options={[blank, ...d.options]} onChange={(v) => put({ details: { ...f.details, [d.id]: v || undefined } })} /></Field>)}</View></View>
    {error && (chipError || !known) && <Alert>{chipError ?? error.message}</Alert>}<Btn busy={busy} style={{ alignSelf: "flex-start" }} onPress={() => run(async () => { await api("/profiles/me", { method: "PATCH", body: f }); await Promise.all(["profile", "me"].map((k) => qc.invalidateQueries({ queryKey: [k] }))); onSaved(); })}>{action}</Btn></View>;
}
