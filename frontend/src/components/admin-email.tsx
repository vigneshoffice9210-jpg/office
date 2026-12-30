"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "./api";
import { Loading } from "./mark";
import { useToast } from "./providers";
import { Alert, Button, Failed, Field, Modal, useAction } from "./ui";

interface Setup { saved: boolean; local: boolean; host: string; port: number; user: string; hasPass: boolean; fromName: string; fromEmail: string }
const PRESETS = [["Gmail", "smtp.gmail.com", "587"], ["Microsoft 365", "smtp.office365.com", "587"]] as const;

function EmailForm({ s, boss }: { s: Setup; boss: boolean }) {
  const [f, setF] = useState({ host: s.host, port: String(s.port), user: s.user, pass: "", fromName: s.fromName, fromEmail: s.fromEmail }), [remove, setRemove] = useState(false);
  const { busy, error, run, fieldError } = useAction(), del = useAction(), qc = useQueryClient(), toast = useToast();
  const same = f.host.trim().toLowerCase() === s.host && Number(f.port) === s.port && f.user.trim() === s.user, keep = s.hasPass && same;
  const text = (k: keyof typeof f) => ({ className: "field", value: f[k], disabled: !boss, autoComplete: "off", onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }) });
  const fresh = () => qc.invalidateQueries({ queryKey: ["admin", "email"] });
  return <form aria-label="Email server" className="grid max-w-2xl gap-6 rounded-3xl border-2 border-line p-6" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/email", { method: "PUT", body: { ...f, port: Number(f.port) } }); setF({ ...f, pass: "" }); await fresh(); toast("Email is connected"); }); }}>
    {boss && <div className="flex flex-wrap items-center gap-3"><span className="font-semibold">Fill in for</span>{PRESETS.map(([label, host, port]) => <Button key={label} tone="line" className="btn-sm" onClick={() => setF({ ...f, host, port })}>{label}</Button>)}</div>}
    <div className="grid gap-5 sm:grid-cols-[1fr_8rem]"><Field label="Server" error={fieldError("host")}>{(a) => <input {...a} {...text("host")} placeholder="smtp.example.com" spellCheck={false} required />}</Field><Field label="Port" error={fieldError("port")}>{(a) => <input {...a} {...text("port")} type="number" min={1} max={65535} required />}</Field></div>
    <div className="grid gap-5 sm:grid-cols-2"><Field label="Username" hint="Usually the full email address" error={fieldError("user")}>{(a) => <input {...a} {...text("user")} spellCheck={false} />}</Field><Field label="Password" hint={keep ? "Saved. Leave empty to keep it" : "Gmail needs an app password, not your normal one"} error={fieldError("pass")}>{(a) => <input {...a} {...text("pass")} type="password" autoComplete="new-password" required={!!f.user && !keep} />}</Field></div>
    <div className="grid gap-5 sm:grid-cols-2"><Field label="Sender name" error={fieldError("fromName")}>{(a) => <input {...a} {...text("fromName")} maxLength={60} required />}</Field><Field label="Sender email" hint="Members see this address" error={fieldError("fromEmail")}>{(a) => <input {...a} {...text("fromEmail")} type="email" required />}</Field></div>
    {error && !fieldError(error.field ?? "") && <Alert>{error.message}</Alert>}
    {boss ? <div className="flex flex-wrap gap-3"><Button type="submit" busy={busy}>Check and save</Button>{s.saved && <Button tone="line" onClick={() => setRemove(true)}>Remove</Button>}</div> : <p className="text-mute">Only a super administrator can change this.</p>}
    <Modal open={remove} onClose={() => setRemove(false)} title="Remove the email server?"><p>{s.local ? "Codes will be printed in the terminal that runs the site instead." : "Nobody can sign up or reset a password until you add one again."}</p>{del.error && <div className="mt-4"><Alert>{del.error.message}</Alert></div>}<div className="mt-6 flex gap-3"><Button busy={del.busy} onClick={() => del.run(async () => { await api("/admin/email", { method: "DELETE" }); await fresh(); setRemove(false); toast("Email server removed"); })}>Remove</Button><Button tone="line" onClick={() => setRemove(false)}>Keep</Button></div></Modal></form>;
}
function TestEmail() {
  const [to, setTo] = useState(""), { busy, error, run } = useAction(), toast = useToast();
  return <form aria-label="Test email" className="mt-10 grid max-w-2xl gap-4" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/email/test", { body: { to: to.trim() } }); toast(`Test email sent to ${to.trim()}`); }); }}><div><h2 className="text-2xl">Send a test email</h2><p className="mt-1 text-mute">If it doesn't arrive in a few minutes, look in the spam folder.</p></div>
    <div className="flex flex-wrap items-end gap-3"><div className="min-w-60 flex-1"><Field label="Send it to">{(a) => <input {...a} type="email" className="field" value={to} onChange={(e) => setTo(e.target.value)} required />}</Field></div><Button type="submit" tone="line" busy={busy}>Send test</Button></div>{error && <Alert>{error.message}</Alert>}</form>;
}
export function AdminEmail() {
  const me = useQuery<{ role: string }>({ queryKey: ["admin"], queryFn: () => api("/admin/auth/me") }), q = useQuery<Setup>({ queryKey: ["admin", "email"], queryFn: () => api("/admin/email") });
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  if (!q.data || !me.data) return <Loading />;
  const s = q.data, boss = me.data.role === "super_admin";
  return <><h1 className="text-4xl font-extrabold">Email</h1><p className="mt-2 max-w-2xl text-mute">The email server (SMTP) that sends sign-up and password codes.</p>
    <p role="status" className={`mb-8 mt-6 max-w-2xl rounded-3xl p-5 font-medium ${s.saved ? "bg-pink" : "bg-pink-soft"}`}>{s.saved ? `Connected. Emails are sent from ${s.fromEmail}.` : s.local ? "Not set up. Codes are printed in the terminal that runs the site, so only you can see them." : "Not set up. Nobody can sign up or reset a password until you add an email server."}</p>
    <EmailForm key={String(s.saved)} s={s} boss={boss} />{s.saved && boss && <TestEmail />}</>;
}
