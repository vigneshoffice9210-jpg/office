"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { COUNTRY_CODES, countryName, GENDERS, INTENTIONS, INTERESTS, LANGUAGES, MAX_PHOTOS } from "@shared/options";
import { DETAILS, HEIGHT, heightLabel, type Details } from "@shared/filters";
import type { Preferences, ProfileCard } from "@shared/types";
import { api, photoUrl } from "./api";
import { Alert, Button, Chips, Field, useAction } from "./ui";
import { Mark } from "./mark";

export interface EditableProfile { displayName: string; gender: string; bio: string; profession: string; designation: string; city: string; countryCode: string; languages: string[]; interests: string[]; intention: string; heightCm: number | null; details: Details }
export interface MyProfile { profile: EditableProfile; dob: string; photos: { id: string; status: string }[]; preview: ProfileCard; preferences: Preferences | null }
export const useMyProfile = () => useQuery<MyProfile>({ queryKey: ["profile"], queryFn: () => api("/profiles/me") });
const asOptions = (l: readonly string[]) => l.map((x) => ({ id: x, label: x }));

export function PhotoEditor({ photos }: { photos: MyProfile["photos"] }) {
  const qc = useQueryClient(), input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useAction();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["profile"] }), qc.invalidateQueries({ queryKey: ["me"] })]);
  const upload = (files: FileList | null) => files?.length && run(async () => {
    try { for (const f of [...files].slice(0, MAX_PHOTOS - photos.length)) { const form = new FormData(); form.set("photo", f); await api("/profiles/photos", { form }); } } finally { await refresh(); if (input.current) input.current.value = ""; }
  });
  return (
    <section><h2 className="text-xl">Photos</h2><p className="mt-1 text-mute">Add up to {MAX_PHOTOS}. A clear photo of your face goes first. Location data is removed from every photo.</p>
      <ul className="mt-4 grid grid-cols-3 gap-3">{photos.map((p, i) => (
        <li key={p.id} className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-pink-mid"><img src={photoUrl(p.id)!} alt={`Your photo ${i + 1}`} className="size-full object-cover" />
          {p.status !== "approved" && <span className="absolute left-2 top-2 rounded-full bg-paper px-2.5 py-0.5 text-sm font-semibold">{p.status === "pending" ? "In review" : "Not approved"}</span>}
          <div className="absolute inset-x-2 bottom-2 flex justify-between">{i > 0 && p.status !== "rejected" ? <button type="button" aria-label={`Make photo ${i + 1} your main photo`} onClick={() => run(async () => { await api(`/profiles/photos/${p.id}`, { method: "PATCH" }); await refresh(); })} className="grid size-11 place-items-center rounded-full bg-paper hover:bg-pink"><Star className="size-5" /></button> : <span />}
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => run(async () => { await api(`/profiles/photos/${p.id}`, { method: "DELETE" }); await refresh(); })} className="grid size-11 place-items-center rounded-full bg-paper hover:bg-pink"><Trash2 className="size-5" /></button></div></li>))}
        {photos.length < MAX_PHOTOS && <li><button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid aspect-[4/5] w-full place-content-center justify-items-center gap-2 rounded-2xl border-2 border-dashed border-ink font-semibold hover:bg-pink-soft">{busy ? <Mark loading className="w-12" /> : <><ImagePlus className="size-7" />Add photo</>}</button></li>}</ul>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Choose photos" onChange={(e) => upload(e.target.files)} />{error && <div className="mt-4"><Alert>{error.message}</Alert></div>}</section>
  );
}

export function ProfileForm({ data, action, onSaved }: { data: MyProfile; action: string; onSaved: () => void }) {
  const [f, setF] = useState(data.profile);
  const { busy, error, run, setError, fieldError } = useAction();
  const qc = useQueryClient();
  const put = (p: Partial<EditableProfile>) => { setF((x) => ({ ...x, ...p })); if (error) setError(null); };
  const text = (k: keyof EditableProfile) => ({ value: f[k] as string, onChange: (e: any) => put({ [k]: e.target.value }), className: "field" });
  const chipError = ["gender", "interests", "languages", "intention"].map(fieldError).find(Boolean);
  const known = ["displayName", "bio", "profession", "designation", "city", "countryCode"].some(fieldError);
  return (
    <form className="grid gap-8" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/profiles/me", { method: "PATCH", body: f }); await Promise.all([qc.invalidateQueries({ queryKey: ["profile"] }), qc.invalidateQueries({ queryKey: ["me"] })]); onSaved(); }); }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" error={fieldError("displayName")}>{(a) => <input {...a} {...text("displayName")} maxLength={40} required />}</Field>
        <Field label="Profession" hint="Optional, like nurse or data analyst" error={fieldError("profession")}>{(a) => <input {...a} {...text("profession")} maxLength={80} />}</Field>
        <Field label="City" hint="People see your city, never your exact location." error={fieldError("city")}>{(a) => <input {...a} {...text("city")} autoComplete="address-level2" maxLength={80} required />}</Field>
        <Field label="Country" error={fieldError("countryCode")}>{(a) => <select {...a} {...text("countryCode")} required><option value="">Choose a country</option>{COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}</select>}</Field>
      </div>
      <Chips label="I am a" options={GENDERS} value={[f.gender] as any} onChange={(v) => put({ gender: v[0] })} max={1} />
      <Chips label="I'm looking for" options={INTENTIONS} value={[f.intention] as any} onChange={(v) => put({ intention: v[0] })} max={1} />
      <Field label="About you" hint={`${500 - f.bio.length} characters left. What would you talk about over coffee?`} error={fieldError("bio")}>{(a) => <textarea {...a} {...text("bio")} className="field min-h-32" maxLength={500} />}</Field>
      <Chips label={`Interests, choose 3 to 10 (${f.interests.length} chosen)`} options={asOptions(INTERESTS)} value={f.interests} onChange={(v) => put({ interests: v })} max={10} />
      <Chips label="Languages" options={asOptions(LANGUAGES)} value={f.languages} onChange={(v) => put({ languages: v })} max={8} />
      <section><h2 className="text-xl">More about you</h2><p className="mb-4 mt-1 text-mute">All optional. What you add shows on your profile, and people can filter by it.</p><div className="grid gap-5 sm:grid-cols-2">
        <Field label="Height">{(a) => <select {...a} className="field" value={f.heightCm ?? ""} onChange={(e) => put({ heightCm: e.target.value ? Number(e.target.value) : null })}><option value="">Rather not say</option>{Array.from({ length: HEIGHT.highest - HEIGHT.lowest + 1 }, (_, i) => HEIGHT.lowest + i).map((h) => <option key={h} value={h}>{heightLabel(h)}</option>)}</select>}</Field>
        {DETAILS.map((d) => <Field key={d.id} label={d.label}>{(a) => <select {...a} className="field" value={f.details[d.id] ?? ""} onChange={(e) => put({ details: { ...f.details, [d.id]: e.target.value || undefined } })}><option value="">Rather not say</option>{d.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>}</Field>)}</div></section>
      {error && (chipError || !known) && <Alert>{chipError ?? error.message}</Alert>}<Button type="submit" busy={busy} className="justify-self-start">{action}</Button>
    </form>
  );
}
