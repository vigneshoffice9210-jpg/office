"use client";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Briefcase, MapPin } from "lucide-react";
import { useState } from "react";
import { REPORT_REASONS } from "@shared/options";
import type { ProfileCard } from "@shared/types";
import { api, photoUrl } from "./api";
import { useToast } from "./providers";
import { Alert, Button, Chips, Field, Modal, Switch, useAction } from "./ui";

export function PassPhoto({ p, children }: { p: ProfileCard; children?: React.ReactNode }) {
  const [i, setI] = useState(0);
  const n = p.photos.length, src = photoUrl(p.photos[Math.min(i, n - 1)]);
  return (
    <div className="relative size-full bg-pink-mid">{src && <img src={src} alt={`${p.displayName}, photo ${i + 1} of ${n}`} draggable={false} className="size-full select-none object-cover" />}
      {n > 1 && <><button type="button" aria-label="Previous photo" onClick={() => setI((i + n - 1) % n)} className="absolute inset-y-0 left-0 z-[1] w-1/3" /><button type="button" aria-label="Next photo" onClick={() => setI((i + 1) % n)} className="absolute inset-y-0 right-0 z-[1] w-1/3" />
        <div aria-hidden className="absolute inset-x-6 top-10 flex gap-1.5">{p.photos.map((x, k) => <span key={x} className={`h-1.5 flex-1 rounded-full ring-1 ring-ink/30 ${k === i ? "bg-paper" : "bg-paper/45"}`} />)}</div></>}
      {children}</div>
  );
}
export function PersonDetails({ p }: { p: ProfileCard }) {
  const work = [p.designation, p.profession].filter(Boolean).join(", ");
  return (
    <div className="grid gap-6">
      <div className="grid gap-2.5">
        {work && <p className="flex gap-3"><Briefcase className="mt-0.5 size-5 shrink-0" aria-hidden />{work}</p>}
        <p className="flex gap-3"><MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />{[p.city, p.country].filter(Boolean).join(", ")}</p>
        <p className="flex gap-3"><BadgeCheck className="mt-0.5 size-5 shrink-0" aria-hidden />{p.isDemo ? "Example profile, not a real person" : "Opened a work mailbox when they joined"}</p>
      </div>
      {p.bio && <p className="whitespace-pre-line text-lg">{p.bio}</p>}
      <div><h3 className="text-lg">Looking for</h3><p className="mt-1 text-mute">{p.intention}</p></div>
      <div><h3 className="text-lg">Interests</h3><ul className="mt-2 flex flex-wrap gap-2">{p.interests.map((x) => <li key={x} className={`rounded-full px-3.5 py-1.5 text-[.95rem] font-medium ${p.sharedInterests.includes(x) ? "bg-pink" : "bg-pink-soft"}`}>{x}</li>)}</ul>
        {p.sharedInterests.length > 0 && <p className="mt-2 text-sm text-mute">You share the ones in bright pink.</p>}</div>
      {p.more.length > 0 && <div><h3 className="text-lg">More about {p.displayName}</h3><dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3">{p.more.map((x) => <div key={x.label}><dt className="text-sm text-mute">{x.label}</dt><dd className="font-medium">{x.value}</dd></div>)}</dl></div>}
      {p.languages.length > 0 && <div><h3 className="text-lg">Speaks</h3><p className="mt-1 text-mute">{p.languages.join(", ")}</p></div>}
    </div>
  );
}
export function SafetyActions({ person, conversationId, onGone }: { person: { id: string; displayName: string }; conversationId?: string; onGone: () => void }) {
  const [open, setOpen] = useState<"block" | "report" | null>(null);
  const [reason, setReason] = useState<string[]>([]), [description, setDescription] = useState(""), [attach, setAttach] = useState(false), [alsoBlock, setAlsoBlock] = useState(true);
  const { busy, error, run } = useAction();
  const toast = useToast(), qc = useQueryClient();
  const gone = (text: string, left: boolean) => { setOpen(null); toast(text); if (left) { qc.invalidateQueries(); onGone(); } };
  return <><button type="button" className="link" onClick={() => setOpen("block")}>Block</button><button type="button" className="link" onClick={() => setOpen("report")}>Report</button>
    <Modal open={open === "block"} onClose={() => setOpen(null)} title={`Block ${person.displayName}?`}><p>You won't see each other anywhere on OfficeCrush, and any chat between you closes. They aren't told.</p>{error && <div className="mt-4"><Alert>{error.message}</Alert></div>}
      <div className="mt-6 flex gap-3"><Button busy={busy} onClick={() => run(async () => { await api("/blocks", { body: { profileId: person.id } }); gone(`${person.displayName} is blocked`, true); })}>Block {person.displayName}</Button><Button tone="line" onClick={() => setOpen(null)}>Keep</Button></div></Modal>
    <Modal open={open === "report"} onClose={() => setOpen(null)} title={`Report ${person.displayName}`}><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/reports", { body: { profileId: person.id, reason: reason[0], description, conversationId, includeMessages: attach, alsoBlock } }); gone("Report sent. A moderator will review it.", alsoBlock); }); }}>
      <Chips label="What happened?" options={REPORT_REASONS} value={reason as any} onChange={setReason} max={1} />
      <Field label="Details" hint="Optional. Only moderators read this.">{(a) => <textarea {...a} className="field min-h-24" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
      {conversationId && <Switch label="Attach our last 20 messages" hint="Moderators can't see your chat otherwise." checked={attach} onChange={setAttach} />}
      <Switch label={`Also block ${person.displayName}`} checked={alsoBlock} onChange={setAlsoBlock} />
      {error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy} disabled={!reason.length}>Send report</Button></form></Modal></>;
}
