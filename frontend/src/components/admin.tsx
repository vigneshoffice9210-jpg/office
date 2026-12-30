"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, ChartNoAxesColumn, CreditCard, IndianRupee, Mail, Eye, Flag, ScrollText, Settings, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { labelOf, REPORT_REASONS } from "@shared/options";
import { dayOf, PLAN_IDS, type PlanId } from "@shared/plans";
import type { ProfileCard } from "@shared/types";
import { api, photoUrl, whenOf } from "./api";
import { Mark, Loading, Logo } from "./mark";
import { PersonDetails } from "./person";
import { useToast } from "./providers";
import { Chips, Alert, Button, Empty, Failed, Field, Modal, Switch, useAction } from "./ui";

const NAV = [["Overview", "/admin", ChartNoAxesColumn, 1], ["Profile review", "/admin/moderation", UserCheck, 1], ["Reports", "/admin/reports", Flag, 1], ["Email domains", "/admin/domains", AtSign, 1], ["Members", "/admin/users", Users, 1], ["Plans", "/admin/plans", CreditCard, 2], ["Payments", "/admin/payments", IndianRupee, 2], ["Email", "/admin/email", Mail, 2], ["Audit log", "/admin/audit-logs", ScrollText, 2], ["Settings", "/admin/settings", Settings, 2]] as const;
const RANK: Record<string, number> = { moderator: 1, admin: 2, super_admin: 3 };
const useAdmin = () => useQuery<{ role: string; email: string }>({ queryKey: ["admin"], queryFn: () => api("/admin/auth/me") });
const get = <T,>(key: string, path: string) => useQuery<T>({ queryKey: ["admin", key], queryFn: () => api(path) }); // eslint-disable-line react-hooks/rules-of-hooks

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), qc = useQueryClient(), me = useAdmin();
  if (me.error) return <Failed error={me.error} retry={() => me.refetch()} />;
  if (!me.data) return <Loading />;
  const rank = RANK[me.data.role];
  return <div className="lg:pl-64"><aside className="bg-ink text-paper lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:p-5"><div className="flex items-center justify-between p-4 lg:p-2"><Logo /></div>
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:mt-8 lg:flex-col lg:px-0">{NAV.filter((n) => rank >= n[3]).map(([l, h, Icon]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className={`flex min-h-12 shrink-0 items-center gap-3 rounded-full px-4 font-semibold ${path === h ? "bg-pink text-ink" : "hover:bg-white/12"}`}><Icon className="size-5" />{l}</Link>)}</nav>
    <div className="mt-auto hidden px-2 text-sm lg:block"><p className="truncate">{me.data.email}</p><p className="text-white/70">{{ moderator: "Moderator", admin: "Administrator", super_admin: "Super administrator" }[me.data.role]}</p><button className="link mt-3" onClick={() => api("/admin/auth/me", { method: "DELETE" }).finally(() => { qc.clear(); location.assign("/admin/login"); })}>Log out</button></div></aside>
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">{children}</main></div>;
}
function List<T>({ title, intro, q, empty, children }: { title: string; intro?: string; q: { data?: T[]; error: Error | null; refetch: () => void }; empty: string; children: (rows: T[]) => React.ReactNode }) {
  return <><h1 className="text-4xl font-extrabold">{title}</h1>{intro && <p className="mt-2 max-w-2xl text-mute">{intro}</p>}<div className="mt-8">{q.error ? <Failed error={q.error} retry={q.refetch} /> : !q.data ? <Loading /> : !q.data.length ? <Empty title={empty}>New items show up here.</Empty> : children(q.data)}</div></>;
}
const Tag = ({ children, on }: { children: React.ReactNode; on?: boolean }) => <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${on ? "bg-pink" : "bg-pink-soft"}`}>{children}</span>;
const Row = ({ children }: { children: React.ReactNode }) => <li className="grid gap-4 border-t-2 border-line py-6">{children}</li>;

/** Every sensitive action asks for a reason, which is written to the audit log. */
function Ask({ title, action, label, open, onClose, onDone, children }: { children?: React.ReactNode; title: string; action: string; label: string; open: boolean; onClose: () => void; onDone: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState(""); const { busy, error, run } = useAction();
  return <Modal open={open} onClose={onClose} title={title}><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await onDone(reason); setReason(""); onClose(); }); }}>{children}<Field label={label}>{(a) => <textarea {...a} className="field min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} required />}</Field>{error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy} className="justify-self-start">{action}</Button></form></Modal>;
}

export function AdminLogin() {
  const router = useRouter(), qc = useQueryClient();
  const [f, setF] = useState({ email: "", password: "", code: "" }), [stage, setStage] = useState<{ enroll: { qr: string; secret: string } | null } | null>(null);
  const { busy, error, run } = useAction();
  return <main className="grid min-h-dvh place-items-center bg-ink p-4"><div className="w-full max-w-md rounded-[36px] bg-paper p-7 sm:p-10"><Mark className="w-20" /><h1 className="mt-6 text-4xl font-extrabold">{stage?.enroll ? "Set up two-step login" : stage ? "Enter your code" : "Admin console"}</h1>
    {!stage ? <form className="mt-7 grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => setStage(await api("/admin/auth/login", { body: { email: f.email, password: f.password } }))); }}><Field label="Email">{(a) => <input {...a} type="email" autoComplete="username" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />}</Field><Field label="Password">{(a) => <input {...a} type="password" autoComplete="current-password" className="field" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />}</Field>{error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Log in</Button></form>
      : <form className="mt-5 grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/auth/mfa", { body: { code: f.code } }); qc.clear(); router.push("/admin"); }); }}>{stage.enroll && <><p>Scan this with an authenticator app, such as Google or Microsoft Authenticator.</p><img src={stage.enroll.qr} alt="QR code for your authenticator app" className="justify-self-center" /><p className="text-sm text-mute">Can't scan? Enter this key: <span className="select-all break-all font-semibold text-ink" data-testid="totp-secret">{stage.enroll.secret}</span></p></>}
        <Field label="6-digit code from your app">{(a) => <input {...a} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="field" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, "") })} required autoFocus />}</Field>{error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Confirm code</Button></form>}</div></main>;
}

export function Overview() {
  const q = get<Record<string, number>>("metrics", "/admin/metrics");
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const m = q.data, pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "None yet");
  const todo = [["Profiles to review", m.profilesToReview, "/admin/moderation"], ["Photos to review", m.photosToReview, "/admin/moderation"], ["Open reports", m.openReports, "/admin/reports"]] as const;
  return <><h1 className="text-4xl font-extrabold">Overview</h1><h2 className="mb-4 mt-8 text-xl">Waiting for you</h2><ul className="grid gap-3 sm:grid-cols-3">{todo.map(([l, n, h]) => <li key={l}><Link href={h} className={`block rounded-3xl p-5 ${n ? "bg-pink" : "bg-pink-soft"}`}><span className="block font-display text-4xl font-bold">{n}</span>{l}</Link></li>)}</ul>
    <h2 className="mb-2 mt-12 text-xl">How it's going</h2><dl className="grid sm:grid-cols-2 sm:gap-x-12">{([["Members", m.members], ["Email domains", m.domains], ["Active in the last 7 days", m.active7], ["Approved profiles", m.approved], ["Likes sent", m.likes], ["Matches", m.matches], ["Matches with a first message", pct(m.started, m.matches)], ["Likes that became matches", pct(m.matches * 2, m.likes)], ["Calls answered", m.calls]] as const).map(([l, n]) => <div key={l} className="flex justify-between border-b-2 border-line py-4"><dt>{l}</dt><dd className="font-display text-xl font-bold tabular-nums">{n}</dd></div>)}</dl></>;
}

interface Review { isNew: boolean; card: ProfileCard; photos: { id: string; status: string }[] }
function ReviewRow({ r }: { r: Review }) {
  const [bad, setBad] = useState<string[]>([]), [back, setBack] = useState(false); const { busy, error, run } = useAction(); const qc = useQueryClient(), toast = useToast();
  const decide = async (body: object, done: string) => { await api(`/admin/moderation/${r.card.id}`, { body: { ...body, rejectPhotos: bad } }); toast(done); qc.invalidateQueries({ queryKey: ["admin"] }); };
  return <Row><div className="flex flex-wrap items-center gap-3"><h2 className="text-2xl">{r.card.displayName}, {r.card.age}</h2><Tag on={r.isNew}>{r.isNew ? "New member" : "Edited"}</Tag></div>
    <div className="grid gap-8 lg:grid-cols-2"><div><ul className="grid grid-cols-3 gap-3">{r.photos.filter((p) => p.status !== "rejected").map((p, i) => { const x = bad.includes(p.id); return <li key={p.id}><button aria-pressed={x} aria-label={`Reject photo ${i + 1}`} onClick={() => setBad(x ? bad.filter((b) => b !== p.id) : [...bad, p.id])} className={`relative block overflow-hidden rounded-2xl ${x ? "ring-4 ring-ink" : ""}`}><img src={photoUrl(p.id)!} alt={`Photo ${i + 1} of ${r.card.displayName}`} className={`aspect-[4/5] w-full object-cover ${x ? "opacity-35" : ""}`} />{x && <span className="absolute inset-0 grid place-items-center font-bold">Reject</span>}</button><span className="text-sm text-mute">{p.status === "pending" ? "New" : "Approved"}</span></li>; })}</ul><p className="mt-2 text-sm text-mute">Select a photo to reject it.</p></div><PersonDetails p={r.card} /></div>
    {error && <Alert>{error.message}</Alert>}<div className="flex gap-3"><Button tone="pink" busy={busy} onClick={() => run(() => decide({ decision: "approve" }, "Profile approved"))}>Approve profile</Button><Button tone="line" onClick={() => setBack(true)}>Send back</Button></div>
    <Ask open={back} onClose={() => setBack(false)} title={`Send ${r.card.displayName}'s profile back`} label="What should they change? They will read this." action="Send back" onDone={(note) => decide({ decision: "reject", note }, "Sent back to the member")} /></Row>;
}
export const Moderation = () => <List title="Profile review" q={get<Review[]>("moderation", "/admin/moderation")} empty="Nothing to review">{(rows) => <ul>{rows.map((r) => <ReviewRow key={r.card.id} r={r} />)}</ul>}</List>;

interface Report { id: string; reportedId: string | null; reportedStatus: string | null; total: number; reason: string; status: string; resolution: string | null; at: string; description: string; evidence: { from: string; text: string; photo?: string; voice?: boolean }[] }
function ReportRow({ r, canSuspend }: { r: Report; canSuspend: boolean }) {
  const [ask, setAsk] = useState<null | { status: string; suspend: boolean; title: string; action: string }>(null); const qc = useQueryClient(), toast = useToast();
  return <Row><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl">{labelOf(REPORT_REASONS, r.reason)}</h2><Tag on={r.status === "open"}>{{ open: "Open", resolved: "Resolved", dismissed: "Dismissed" }[r.status]}</Tag>{r.total > 1 && <Tag>{r.total} reports about this member</Tag>}<span className="text-mute">{whenOf(r.at)}</span></div>
    {r.description && <p>{r.description}</p>}{r.evidence.length > 0 && <details><summary className="link">Read the {r.evidence.length} attached messages</summary><ul className="mt-3 grid gap-2 rounded-2xl bg-pink-soft p-4">{r.evidence.map((m, i) => <li key={i}><strong>{m.from === "reporter" ? "Reporter" : "Reported member"}:</strong> {m.photo && m.voice ? <audio controls preload="none" src={`/api/v1/admin/reports/${r.id}/media/${m.photo}`} aria-label="Voice message attached to the report" className="mt-2 w-full max-w-sm" /> : m.photo ? <img src={`/api/v1/admin/reports/${r.id}/media/${m.photo}`} alt={`${m.text} attached to the report`} loading="lazy" className="mt-2 max-h-64 rounded-2xl" /> : m.text}</li>)}</ul></details>}{r.resolution && <p className="text-mute">Outcome: {r.resolution}</p>}{!r.reportedId && <p className="text-mute">The reported member has deleted their account.</p>}
    {r.status === "open" && <div className="flex flex-wrap gap-3">{canSuspend && r.reportedId && r.reportedStatus === "active" && <Button onClick={() => setAsk({ status: "resolved", suspend: true, title: "Suspend this member?", action: "Suspend and resolve" })}>Suspend member</Button>}<Button tone="line" onClick={() => setAsk({ status: "resolved", suspend: false, title: "Resolve this report", action: "Resolve report" })}>Resolve</Button><Button tone="line" onClick={() => setAsk({ status: "dismissed", suspend: false, title: "Dismiss this report", action: "Dismiss report" })}>Dismiss</Button></div>}
    <Ask open={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ""} action={ask?.action ?? ""} label="What did you find?" onDone={async (resolution) => { await api(`/admin/reports/${r.id}`, { method: "PATCH", body: { status: ask!.status, suspend: ask!.suspend, resolution } }); toast("Report updated"); qc.invalidateQueries({ queryKey: ["admin"] }); }} /></Row>;
}
export function Reports() { const me = useAdmin(); return <List title="Reports" intro="Members can attach messages to a report. Those are the only chat messages you can read." q={get<Report[]>("reports", "/admin/reports")} empty="No reports">{(rows) => <ul>{rows.map((r) => <ReportRow key={r.id} r={r} canSuspend={RANK[me.data?.role ?? "moderator"] >= 2} />)}</ul>}</List>; }

interface Domain { id: string; domain: string; status: string; members: number }
export function Domains() {
  const q = get<Domain[]>("domains", "/admin/domains"), me = useAdmin(), qc = useQueryClient(), toast = useToast(), can = RANK[me.data?.role ?? "moderator"] >= 2;
  const [add, setAdd] = useState(false), [domain, setDomain] = useState(""), [pause, setPause] = useState<Domain | null>(null), { busy, error, run } = useAction(), s = useAction();
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const set = (d: Domain, status: string) => s.run(async () => { await api(`/admin/domains/${d.id}`, { method: "PATCH", body: { status } }); setPause(null); toast(`${d.domain} ${status === "approved" ? "allowed" : "blocked"}`); refresh(); });
  return <><div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-4xl font-extrabold">Email domains</h1><p className="mt-2 max-w-xl text-mute">Anyone with a mailbox on a work domain can join. A domain is listed here when its first member joins. Personal and temporary email providers are always refused.</p></div>{can && <Button onClick={() => setAdd(true)}>Block a domain</Button>}</div>
    {q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : !q.data ? <Loading /> : !q.data.length ? <Empty title="No domains yet">The first one appears when someone joins.</Empty> : <ul className="mt-8">{q.data.map((d) => <li key={d.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t-2 border-line py-4"><span className="min-w-0 grow break-all font-semibold">{d.domain}</span><span className="tabular-nums text-mute">{d.members} member{d.members === 1 ? "" : "s"}</span><Tag on={d.status !== "approved"}>{d.status === "approved" ? "Allowed" : "Blocked"}</Tag>{can && <Button tone="line" className="btn-sm" onClick={() => (d.status === "approved" ? setPause(d) : set(d, "approved"))}>{d.status === "approved" ? "Block" : "Allow"}</Button>}</li>)}</ul>}
    <Modal open={!!pause} onClose={() => setPause(null)} title={`Block ${pause?.domain}?`}><p>{pause?.members} member{pause?.members === 1 ? "" : "s"} will be logged out and can't come back until you allow it again.</p>{s.error && <Alert>{s.error.message}</Alert>}<div className="mt-6 flex gap-3"><Button busy={s.busy} onClick={() => pause && set(pause, "suspended")}>Block domain</Button><Button tone="line" onClick={() => setPause(null)}>Keep it</Button></div></Modal>
    <Modal open={add} onClose={() => setAdd(false)} title="Block a domain"><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/domains", { body: { domain } }); setAdd(false); setDomain(""); toast("Domain blocked"); refresh(); }); }}><Field label="Email domain" hint="The part after the @. Nobody will be able to join from it.">{(a) => <input {...a} className="field" placeholder="company.com" value={domain} onChange={(e) => setDomain(e.target.value)} required />}</Field>{error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Block domain</Button></form></Modal></>;
}

const PLAN_NAMES: Record<PlanId, string> = { free: "Free", basic: "Basic", medium: "Medium", pro: "Pro" };
interface AdminUser { id: string; name: string; status: string; plan: PlanId; planUntil: string | null; moderation: string; domain: string; reports: number; isDemo: boolean; joined: string }
function UserRow({ u, can }: { u: AdminUser; can: boolean }) {
  const [plain, setPlain] = useState<{ email: string } | null>(null), [ask, setAsk] = useState<"reveal" | "status" | "plan" | null>(null); const qc = useQueryClient(), toast = useToast(); const active = u.status === "active", [plan, setPlan] = useState<PlanId>(u.plan);
  return <Row><div className="grid items-center gap-4 lg:grid-cols-[1fr_auto]"><div className="min-w-0"><p className="font-display text-xl font-bold">{u.name}</p>{plain && <p className="break-all">{plain.email}</p>}
    <div className="mt-3 flex flex-wrap items-center gap-2"><Tag>{u.domain}</Tag><Tag on={!active}>{active ? "Active" : "Suspended"}</Tag><Tag>{{ approved: "Profile live", pending: "In review", rejected: "Sent back", incomplete: "Not finished" }[u.moderation]}</Tag><Tag on={u.plan !== "free"}>{PLAN_NAMES[u.plan]}{u.planUntil && ` until ${dayOf(u.planUntil)}`}</Tag>{u.isDemo && <Tag>Example profile</Tag>}{u.reports > 0 && <Tag on>{u.reports} report{u.reports > 1 ? "s" : ""}</Tag>}</div></div>
    {can && <div className="flex flex-wrap gap-3"><Button tone="line" className="btn-sm" onClick={() => { setPlan(u.plan); setAsk("plan"); }}>Change plan</Button><Button tone="line" className="btn-sm" onClick={() => (plain ? setPlain(null) : setAsk("reveal"))}>{plain ? "Hide email" : <><Eye className="size-4" />Show email</>}</Button><Button tone="line" className="btn-sm" onClick={() => setAsk("status")}>{active ? "Suspend" : "Restore"}</Button></div>}</div>
    <Ask open={ask === "reveal"} onClose={() => setAsk(null)} title="Show this member's email?" label="Reason, saved in the audit log" action="Show email" onDone={async (reason) => setPlain(await api(`/admin/users/${u.id}/reveal`, { body: { reason } }))} />
    <Ask open={ask === "plan"} onClose={() => setAsk(null)} title={`Change ${u.name}'s plan`} label="Reason, saved in the audit log" action="Change plan" onDone={async (reason) => { await api(`/admin/users/${u.id}/plan`, { method: "PATCH", body: { plan, reason } }); toast(`${u.name} is on ${PLAN_NAMES[plan]}`); qc.invalidateQueries({ queryKey: ["admin"] }); }}><Chips label="New plan" options={PLAN_IDS.map((id) => ({ id, label: PLAN_NAMES[id] }))} value={[plan]} onChange={(v) => setPlan(v[0])} max={1} /><p className="text-mute">No payment is taken, and it has no end date.{u.planUntil && " It replaces the time they paid for."}</p></Ask>
    <Ask open={ask === "status"} onClose={() => setAsk(null)} title={active ? "Suspend this member?" : "Restore this member?"} label="Reason, saved in the audit log" action={active ? "Suspend member" : "Restore member"} onDone={async (reason) => { await api(`/admin/users/${u.id}/status`, { method: "PATCH", body: { status: active ? "suspended" : "active", reason } }); toast(active ? "Member suspended" : "Member restored"); qc.invalidateQueries({ queryKey: ["admin"] }); }} /></Row>;
}
export function Members() {
  const [text, setText] = useState(""), [email, setEmail] = useState(""), me = useAdmin();
  const q = useQuery<AdminUser[]>({ queryKey: ["admin", "users", email], queryFn: () => api(`/admin/users${email ? `?email=${encodeURIComponent(email)}` : ""}`) });
  return <><form className="float-right mb-4 flex w-full max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setEmail(text.trim()); }}><label htmlFor="find" className="sr-only">Full email address</label><input id="find" className="field" placeholder="Full email address" value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setEmail(""); }} /><Button type="submit">Find</Button></form>
    <List title="Members" intro="Email addresses are hidden. Showing one needs a reason, which is logged." q={q} empty={email ? "No member with that email" : "No members yet"}>{(rows) => <ul className="clear-both">{rows.map((u) => <UserRow key={u.id} u={u} can={RANK[me.data?.role ?? "moderator"] >= 2} />)}</ul>}</List></>;
}
interface Log { id: string; action: string; entity: string; entityId: string | null; details: string | null; at: string; by: string }
export const AuditLog = () => <List title="Audit log" intro="The latest 100 staff actions." q={get<Log[]>("audit", "/admin/audit-logs")} empty="No actions yet">{(rows) => <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b-2 border-ink">{["When", "Who", "Action", "Details"].map((h) => <th key={h} className="py-3 pr-4 font-semibold">{h}</th>)}</tr></thead><tbody>{rows.map((l) => <tr key={l.id} className="border-b-2 border-line align-top"><td className="whitespace-nowrap py-3 pr-4">{new Date(l.at).toLocaleString()}</td><td className="pr-4 pt-3">{l.by}</td><td className="pr-4 pt-3 font-semibold">{l.action}</td><td className="pt-3 text-mute">{l.details}</td></tr>)}</tbody></table></div>}</List>;
export function AdminSettings() {
  const q = get<{ requireProfileReview: boolean }>("settings", "/admin/settings"), me = useAdmin(), qc = useQueryClient(); const { busy, error, run } = useAction();
  if (!q.data) return q.error ? <Failed error={q.error} retry={() => q.refetch()} /> : <Loading />;
  const boss = me.data?.role === "super_admin";
  return <><h1 className="text-4xl font-extrabold">Settings</h1><div className="mt-8 max-w-xl"><Switch label="Check every new profile and photo by hand" hint={boss ? "When this is off, profiles and photos go live without anyone looking at them." : "Only a super administrator can change this."} checked={q.data.requireProfileReview} disabled={!boss || busy} onChange={(v) => run(async () => { await api("/admin/settings", { method: "PATCH", body: { requireProfileReview: v } }); await qc.invalidateQueries({ queryKey: ["admin", "settings"] }); })} />{error && <Alert>{error.message}</Alert>}</div></>;
}
