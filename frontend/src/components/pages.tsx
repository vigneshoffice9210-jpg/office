"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Eye } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ProfileCard } from "@shared/types";
import { api, whenOf } from "./api";
import { PhotoEditor, ProfileForm, useMyProfile } from "./forms";
import { useBilling } from "./plans";
import { dayOf } from "@shared/plans";
import { PreferencesForm } from "./filters";
import { Mark, Loading, Logo } from "./mark";
import { PassPhoto, PersonDetails, SafetyActions } from "./person";
import { useToast } from "./providers";
import { Tilt } from "./tilt";
import { keepQuota, showMatch, useMe } from "./shell";
import { Alert, Button, Empty, Failed, Field, Modal, Switch, useAction } from "./ui";

const Page = ({ title, children, narrow }: { title: string; children: React.ReactNode; narrow?: boolean }) => <div className={`mx-auto px-4 pb-12 md:px-8 md:py-10 ${narrow ? "max-w-3xl" : "max-w-6xl"}`}><h1 className="mb-6 text-3xl font-extrabold md:text-4xl">{title}</h1>{children}</div>;

export function Likes() {
  const me = useMe(), qc = useQueryClient(), toast = useToast();
  const q = useQuery<ProfileCard[]>({ queryKey: ["likes"], queryFn: () => api("/likes/received"), enabled: me.data?.moderation === "approved" });
  const [open, setOpen] = useState<ProfileCard | null>(null);
  const act = (p: ProfileCard, action: "like" | "pass") => {
    setOpen(null); qc.setQueryData<ProfileCard[]>(["likes"], (l) => l?.filter((x) => x.id !== p.id));
    api("/swipes", { body: { profileId: p.id, action } }).then((r) => { keepQuota(qc, r.quota); if (r.matched) showMatch(r); qc.invalidateQueries({ queryKey: ["chats"] }); }).catch((e) => { toast(e.message); qc.invalidateQueries({ queryKey: ["likes"] }); qc.invalidateQueries({ queryKey: ["quota"] }); });
  };
  const buttons = (p: ProfileCard) => <div className="flex gap-2"><Button tone="line" className="flex-1 !px-3" onClick={() => act(p, "pass")} aria-label={`Pass on ${p.displayName}`}>Pass</Button><Button tone="pink" className="flex-1 !px-3" onClick={() => act(p, "like")} aria-label={`Like ${p.displayName} back`}>Like back</Button></div>;
  return <Page title="Likes">{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : me.data?.moderation !== "approved" ? <Empty title="Not just yet">People can like you once your profile is approved.</Empty> : !q.data ? <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>
    : !q.data.length ? <Empty title="No new likes" action={<Link href="/app/discover" className="btn btn-black">Go to Discover</Link>}>When someone likes you, they'll appear here and you can like them back.</Empty>
    : <><p className="-mt-3 mb-6 text-mute">These people already like you. Like one back and you match.</p><ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4"><AnimatePresence>{q.data.map((p) => (
      <motion.li layout key={p.id} exit={{ opacity: 0, scale: .8 }}><Tilt><button onClick={() => setOpen(p)} className="pass block w-full text-left" aria-label={`See ${p.displayName}'s profile`}><div className="aspect-[4/5]"><PassPhoto p={{ ...p, photos: p.photos.slice(0, 1) }} /></div><span className="block px-4 py-3 font-display text-lg font-bold text-paper">{p.displayName}, {p.age}</span></button></Tilt><div className="mt-3">{buttons(p)}</div></motion.li>))}</AnimatePresence></ul></>}
    <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `${open.displayName}, ${open.age}` : ""}>{open && <><div className="pass mb-6 aspect-[4/5]"><PassPhoto p={open} /></div><PersonDetails p={open} /><div className="mt-6">{buttons(open)}</div><div className="mt-6 flex gap-6"><SafetyActions person={open} onGone={() => setOpen(null)} /></div></>}</Modal></Page>;
}

export function ProfilePage() {
  const q = useMyProfile(), me = useMe(), toast = useToast();
  const [preview, setPreview] = useState(false);
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <Page title="Your profile" narrow>
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-ink p-5 text-paper"><p className="max-w-md">{{ approved: "Your profile is live.", pending: "Your profile is being checked. You can keep editing.", rejected: `Change this, then save: ${me.data?.moderationNote ?? ""}`, incomplete: "Finish your profile to go live." }[me.data?.moderation ?? "pending"]}</p><Button tone="pink" onClick={() => setPreview(true)}><Eye className="size-5" />See what others see</Button></div>
    <div className="panel mb-5"><PhotoEditor photos={q.data.photos} /></div><div className="panel"><ProfileForm data={q.data} action="Save profile" onSaved={() => toast("Profile saved")} /></div>
    <Modal open={preview} onClose={() => setPreview(false)} title={`${q.data.preview.displayName}, ${q.data.preview.age}`}><div className="pass mb-6 aspect-[4/5]"><PassPhoto p={q.data.preview} /></div><PersonDetails p={q.data.preview} /></Modal></Page>;
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="panel mb-5"><h2 className="mb-5 text-2xl">{title}</h2>{children}</section>;

function ChangeEmail({ current }: { current: string }) {
  const [f, setF] = useState({ email: "", password: "", code: "" }), [sent, setSent] = useState(false);
  const { busy, error, run } = useAction(); const qc = useQueryClient(), toast = useToast();
  return <form className="grid max-w-md gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { if (!sent) { await api("/account/email", { body: { email: f.email, password: f.password } }); setSent(true); } else { await api("/account/email", { method: "PATCH", body: { email: f.email, code: f.code } }); setSent(false); setF({ email: "", password: "", code: "" }); toast("Email changed"); qc.invalidateQueries(); } }); }}>
    <p className="text-mute">You use {current}. Changing jobs? Move your account to your new work email.</p>
    {!sent ? <><Field label="New work email">{(a) => <input {...a} type="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />}</Field><Field label="Your password">{(a) => <input {...a} type="password" autoComplete="current-password" className="field" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />}</Field></>
      : <Field label={`Code sent to ${f.email}`}>{(a) => <input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="field" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, "") })} required />}</Field>}
    {error && <Alert>{error.message}</Alert>}<Button type="submit" tone="line" busy={busy} className="justify-self-start">{sent ? "Confirm new email" : "Send a code"}</Button></form>;
}
function ChangePassword() {
  const [f, setF] = useState({ current: "", next: "" }); const { busy, error, run } = useAction(); const toast = useToast();
  return <form className="grid max-w-md gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/account/password", { body: f }); setF({ current: "", next: "" }); toast("Password changed. Other devices are logged out."); }); }}>
    <Field label="Current password">{(a) => <input {...a} type="password" autoComplete="current-password" className="field" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />}</Field>
    <Field label="New password" hint="At least 10 characters">{(a) => <input {...a} type="password" autoComplete="new-password" className="field" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required />}</Field>
    {error && <Alert>{error.message}</Alert>}<Button type="submit" tone="line" busy={busy} className="justify-self-start">Change password</Button></form>;
}
const device = (ua: string) => { if (/OfficeCrush app/.test(ua)) return /iPhone/.test(ua) ? "App on iPhone" : "App on Android"; const b = /Edg/.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser"; const o = /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : ""; return o ? `${b} on ${o}` : b; };

function YourPlan() {
  const q = useBilling(), b = q.data;
  return <div className="flex flex-wrap items-center justify-between gap-4"><p className="font-semibold">{b ? b.plans.find((p) => p.id === b.current.id)!.name : q.error ? "Your plan didn't load" : "Loading"}{b?.current.until && <span className="font-normal text-mute"> until {dayOf(b.current.until)}</span>}</p><Link href="/app/plans" className="btn btn-black">See plans</Link></div>;
}
export function SettingsPage() {
  const me = useMe(), qc = useQueryClient(), toast = useToast(), prefs = useMyProfile();
  const sessions = useQuery<{ id: string; device: string; lastSeen: string; current: boolean }[]>({ queryKey: ["sessions"], queryFn: () => api("/account/sessions") });
  const [del, setDel] = useState(false), [password, setPassword] = useState("");
  const a = useAction(), d = useAction();
  const leave = () => { qc.clear(); location.assign("/"); };
  if (!me.data) return <Loading />;
  return <Page title="Settings" narrow>
    <Section title="Who you'd like to meet">{prefs.data ? <PreferencesForm full initial={prefs.data.preferences} action="Save preferences" onSaved={() => qc.resetQueries({ queryKey: ["discover"] })} /> : <Loading />}</Section>
    <Section title="Your plan"><YourPlan /></Section>
    <Section title="Privacy"><Switch label="Hide my profile" hint="You won't be shown to new people. Your matches can still chat with you." checked={me.data.hidden} disabled={a.busy} onChange={(hidden) => a.run(async () => { await api("/profiles/me/visibility", { method: "PATCH", body: { hidden } }); await qc.invalidateQueries({ queryKey: ["me"] }); toast(hidden ? "Your profile is hidden" : "Your profile is visible"); })} /><Link href="/app/blocked" className="link mt-4 inline-block py-2">People you've blocked</Link></Section>
    <Section title="Work email"><ChangeEmail current={me.data.email} /></Section>
    <Section title="Password"><ChangePassword /></Section>
    <Section title="Where you're logged in"><ul className="grid gap-3">{sessions.data?.map((s) => <li key={s.id} className="flex justify-between gap-4"><span className="font-semibold">{device(s.device)}</span><span className="text-mute">{s.current ? "This device" : whenOf(s.lastSeen)}</span></li>)}</ul>
      <div className="mt-6 flex flex-wrap gap-3"><Button tone="line" busy={a.busy} onClick={() => a.run(async () => { await api("/auth/logout", { method: "POST" }); leave(); })}>Log out</Button>{(sessions.data?.length ?? 0) > 1 && <Button tone="line" onClick={() => a.run(async () => { await api("/account/sessions", { method: "DELETE" }); sessions.refetch(); toast("Other devices are logged out"); })}>Log out other devices</Button>}</div>{a.error && <div className="mt-4"><Alert>{a.error.message}</Alert></div>}</Section>
    <Section title="Delete account"><p className="mb-5 max-w-lg text-mute">This removes your profile, photos, matches and messages straight away. It can't be undone.</p><Button tone="line" onClick={() => setDel(true)}>Delete my account</Button></Section>
    <Modal open={del} onClose={() => setDel(false)} title="Delete your account?"><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); d.run(async () => { await api("/account/delete", { body: { password } }); leave(); }); }}><p>Everything goes now, and your matches lose their chat with you. If you only need a break, hide your profile instead.</p>
      <Field label="Your password">{(x) => <input {...x} type="password" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} required />}</Field>{d.error && <Alert>{d.error.message}</Alert>}<div className="flex flex-wrap gap-3"><Button type="submit" busy={d.busy}>Delete my account</Button><Button tone="line" onClick={() => setDel(false)}>Keep it</Button></div></form></Modal></Page>;
}
export function BlockedPage() {
  const q = useQuery<{ id: string; displayName: string; at: string }[]>({ queryKey: ["blocked"], queryFn: () => api("/blocks") }), qc = useQueryClient(), toast = useToast();
  return <Page title="People you've blocked" narrow>{q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : !q.data ? <Loading /> : !q.data.length ? <Empty title="You haven't blocked anyone">You can block someone from their profile or your chat.</Empty> : <ul>{q.data.map((b) => <li key={b.id} className="flex items-center justify-between border-b-2 border-line py-4"><span className="font-semibold">{b.displayName}</span><Button tone="line" className="btn-sm" onClick={() => api(`/blocks/${b.id}`, { method: "DELETE" }).then(() => { qc.invalidateQueries({ queryKey: ["blocked"] }); toast(`${b.displayName} is unblocked`); }).catch((e) => toast(e.message))}>Unblock</Button></li>)}</ul>}</Page>;
}

export function Onboarding({ step }: { step: "profile" | "preferences" }) {
  const router = useRouter(), q = useMyProfile(), me = useMe();
  useEffect(() => { if (me.data?.onboarding === "done" && step === "profile") router.replace("/app/profile"); if (me.data?.onboarding === "profile" && step === "preferences") router.replace("/onboarding/profile"); }, [me.data?.onboarding, step, router]);
  const second = step === "preferences";
  return <><header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5 md:px-8"><Logo /><span className="font-semibold">Step {second ? 2 : 1} of 2</span></header>
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-8"><h1 className="text-4xl font-extrabold sm:text-6xl">{second ? "Who would you like to meet?" : "Make your pass"}</h1><p className="mb-10 mt-3 text-lg text-mute">{second ? "You can change this whenever you like." : "This is what people see. Your email and birth date stay private."}</p>
      {q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : !q.data ? <Loading /> : second ? <PreferencesForm initial={q.data.preferences} action="Finish and see people" onSaved={() => router.push("/app/discover")} />
        : <><PhotoEditor photos={q.data.photos} /><hr className="my-10 border-t-2 border-line" /><ProfileForm data={q.data} action="Save and continue" onSaved={() => { if (q.data.photos.some((p) => p.status !== "rejected")) router.push("/onboarding/preferences"); }} />{!q.data.photos.length && <p className="mt-5 flex items-center gap-3 font-medium"><Mark className="w-8" />Add at least one photo to continue.</p>}</>}</main></>;
}
