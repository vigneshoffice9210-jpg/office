"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { DEFAULT_PREFERENCES, DETAILS, extrasOn, HEIGHT, heightLabel, NO_EXTRAS } from "@shared/filters";
import { COUNTRY_CODES, countryName, GENDERS, INTENTIONS, INTERESTS, LANGUAGES, MAX_PHOTOS } from "@shared/options";
import type { Preferences } from "@shared/types";
import { api } from "./api";
import { useToast } from "./providers";
import { Alert, Button, Chips, Switch, useAction } from "./ui";

type Opt = { id: string; label: string };
const asOptions = (l: readonly string[]) => l.map((x) => ({ id: x, label: x }));

/** Two native sliders on one track, so arrow keys and screen readers work as usual. */
function Range({ label, names, min, max, value, show, onChange }: { label: string; names: [string, string]; min: number; max: number; value: [number, number]; show: (v: [number, number]) => string; onChange: (v: [number, number]) => void }) {
  const [lo, hi] = value, at = (v: number) => (v - min) / (max - min);
  const input = (i: 0 | 1) => <input type="range" min={min} max={max} value={value[i]} aria-label={names[i]} onChange={(e) => { const n = Number(e.target.value); onChange(i ? [lo, Math.max(n, lo)] : [Math.min(n, hi), hi]); }} style={{ zIndex: i === 0 && at(lo) > .5 ? 2 : 1 }} />;
  return <fieldset><div className="mb-2 flex items-baseline justify-between gap-4"><legend className="float-left font-semibold">{label}</legend><span className="font-semibold tabular-nums">{show(value)}</span></div>
    <div className="dual" style={{ "--lo": at(lo), "--hi": at(hi) } as React.CSSProperties}>{input(0)}{input(1)}</div></fieldset>;
}
function Row({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false), id = useId();
  return <div className="border-t-2 border-line"><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
    <span className="shrink-0 font-semibold">{label}</span><span className={`min-w-0 flex-1 truncate text-right ${value ? "font-semibold text-pink-deep" : "text-mute"}`}>{value || "Any"}</span><ChevronDown aria-hidden className={`size-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} /></button>
    {open && <div id={id} className="pb-5">{children}</div>}</div>;
}
function Pick({ label, options, value, onChange }: { label: string; options: readonly Opt[]; value: string[]; onChange: (v: string[]) => void }) {
  const names = value.map((v) => options.find((o) => o.id === v)?.label ?? v);
  return <Row label={label} value={names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(", ")}><div className="[&_legend]:sr-only"><Chips label={label} options={options} value={value} onChange={onChange} /></div></Row>;
}

/** The basics are used at sign-up; `full` adds the optional filters. `pinned` keeps the buttons in view inside a dialog. */
export function PreferencesForm({ initial, action, onSaved, full, pinned }: { initial: Preferences | null; action: string; onSaved: () => void; full?: boolean; pinned?: boolean }) {
  const [f, setF] = useState<Preferences>(initial ?? DEFAULT_PREFERENCES);
  useEffect(() => { if (initial) setF(initial); }, [initial]);
  const { busy, error, run } = useAction(), qc = useQueryClient(), toast = useToast();
  const put = (p: Partial<Preferences>) => setF((x) => ({ ...x, ...p })), count = extrasOn(f);
  return (
    <form className="grid grid-cols-[minmax(0,1fr)] gap-7" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/preferences", { method: "PATCH", body: f }); await Promise.all(["profile", "me"].map((k) => qc.invalidateQueries({ queryKey: [k] }))); if (initial) toast(full ? "Filters saved" : "Preferences saved"); onSaved(); }); }}>
      <Chips label="I'd like to meet" options={GENDERS.map((g) => ({ id: g.id as string, label: { woman: "Women", man: "Men", nonbinary: "Non-binary people", other: "People of other identities" }[g.id] }))} value={f.genders} onChange={(genders) => put({ genders })} />
      <Range label="Age" names={["Youngest age", "Oldest age"]} min={18} max={99} value={[f.minAge, f.maxAge]} show={([a, b]) => `${a} to ${b}`} onChange={([minAge, maxAge]) => put({ minAge, maxAge })} />
      <div className="grid gap-3"><Chips label="Where" options={[{ id: "anywhere", label: "Anywhere" }, { id: "country", label: "My country" }, { id: "city", label: "My city" }, { id: "choose", label: "Choose countries" }]} value={[f.scope]} onChange={(v) => put({ scope: v[0] as Preferences["scope"] })} max={1} />
        {f.scope === "choose" && <><select aria-label="Add a country" className="field" value="" onChange={(e) => put({ countries: [...f.countries, e.target.value] })} disabled={f.countries.length >= 10}><option value="">{f.countries.length >= 10 ? "That's the most you can add" : "Add a country"}</option>{COUNTRY_CODES.filter((c) => !f.countries.includes(c)).map((c) => <option key={c} value={c}>{countryName(c)}</option>)}</select>
          {f.countries.length > 0 && <ul className="flex flex-wrap gap-2">{f.countries.map((c) => <li key={c}><button type="button" aria-label={`Remove ${countryName(c)}`} onClick={() => put({ countries: f.countries.filter((x) => x !== c) })} className="flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 font-medium text-paper">{countryName(c)}<X aria-hidden className="size-4" /></button></li>)}</ul>}</>}</div>
      <Switch label="Include people on my email domain" hint="When this is off, you and your colleagues don't see each other." checked={f.includeOwnCompany} onChange={(includeOwnCompany) => put({ includeOwnCompany })} />
      {full && <section><h3 className="text-xl">More filters</h3><p className="mb-4 mt-1 text-mute">Pick as many as you like. Someone who left a detail blank won't fit a filter on it.</p>
        <Pick label="Looking for" options={INTENTIONS} value={f.intentions} onChange={(intentions) => put({ intentions })} />
        <Pick label="Interests" options={asOptions(INTERESTS)} value={f.interests} onChange={(interests) => put({ interests })} />
        <Pick label="Languages" options={asOptions(LANGUAGES)} value={f.languages} onChange={(languages) => put({ languages })} />
        <Row label="Height" value={f.minHeight && f.maxHeight ? `${f.minHeight} to ${f.maxHeight} cm` : f.minHeight ? `${f.minHeight} cm or taller` : f.maxHeight ? `${f.maxHeight} cm or shorter` : ""}>
          <Range label="Between" names={["Shortest height", "Tallest height"]} min={HEIGHT.min} max={HEIGHT.max} value={[f.minHeight ?? HEIGHT.min, f.maxHeight ?? HEIGHT.max]} show={([a, b]) => a === HEIGHT.min && b === HEIGHT.max ? "Any" : `${a === HEIGHT.min ? "Any" : heightLabel(a)} to ${b === HEIGHT.max ? "any" : heightLabel(b)}`} onChange={([a, b]) => put({ minHeight: a === HEIGHT.min ? null : a, maxHeight: b === HEIGHT.max ? null : b })} /></Row>
        {DETAILS.map((d) => <Pick key={d.id} label={d.label} options={d.options} value={f.details[d.id] ?? []} onChange={(v) => put({ details: { ...f.details, [d.id]: v } })} />)}
        <Row label="Photos" value={f.minPhotos > 1 ? `At least ${f.minPhotos}` : ""}><div className="[&_legend]:sr-only"><Chips label="Photos" options={Array.from({ length: MAX_PHOTOS }, (_, i) => ({ id: String(i + 1), label: i ? `At least ${i + 1}` : "Any" }))} value={[String(f.minPhotos)]} onChange={(v) => put({ minPhotos: Number(v[0]) })} max={1} /></div></Row>
        <div className="grid gap-1 border-t-2 border-line pt-3"><Switch label="Has written a bio" checked={f.hasBio} onChange={(hasBio) => put({ hasBio })} /><Switch label="Active in the last week" checked={f.activeWeek} onChange={(activeWeek) => put({ activeWeek })} /><Switch label="Joined in the last month" checked={f.newMembers} onChange={(newMembers) => put({ newMembers })} />
          <Switch label="Show more people if I run out" hint="Once everyone who fits has been shown, you'll see others too. Who you'd like to meet, age and place always apply." checked={f.widen} onChange={(widen) => put({ widen })} /></div></section>}
      {error && <Alert>{error.message}</Alert>}
      <div className={pinned ? "sticky bottom-0 z-10 -mx-6 -mb-6 flex items-center gap-3 border-t-2 border-line bg-paper px-6 py-4 sm:-mx-8 sm:-mb-8 sm:px-8" : "flex flex-wrap items-center gap-3"}><Button type="submit" busy={busy} className={pinned ? "max-sm:flex-1 max-sm:px-3" : ""}>{action}</Button>{full && count > 0 && <Button tone="line" className={pinned ? "max-sm:flex-1 max-sm:px-3" : ""} onClick={() => put(NO_EXTRAS)}>Clear {count === 1 ? "1 filter" : `${count} filters`}</Button>}</div>
    </form>
  );
}
