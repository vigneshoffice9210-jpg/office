"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState } from "react";
import { dayOf, money, type Billing, type PaymentRow } from "@shared/plans";
import { api } from "./api";
import { Loading } from "./mark";
import { STATUS } from "./plans";
import { useToast } from "./providers";
import { Alert, Button, Failed, Field, Modal, Switch, useAction } from "./ui";

interface Setup { mode: Billing["mode"]; on: boolean; saved: boolean; keyId: string; hasSecret: boolean; hasWebhook: boolean; webhookUrl: string; publicSite: boolean }
const isTest = (id: string) => id.startsWith("rzp_test_");

function RazorpayForm({ s, boss }: { s: Setup; boss: boolean }) {
  const [f, setF] = useState({ on: s.on || !s.saved, keyId: s.keyId, keySecret: "", webhookSecret: "" }), [made, setMade] = useState(false), [remove, setRemove] = useState(false);
  const { busy, error, run, fieldError } = useAction(), del = useAction(), qc = useQueryClient(), toast = useToast();
  const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast(`${what} copied`), () => toast("Couldn't copy. Select the text instead"));
  const fresh = () => ["razorpay", "plans"].map((k) => qc.invalidateQueries({ queryKey: ["admin", k] })), same = f.keyId.trim() === s.keyId;
  const make = () => { setF({ ...f, webhookSecret: Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("") }); setMade(true); };
  return <form aria-label="Razorpay" className="grid max-w-2xl gap-6 rounded-3xl border-2 border-line p-6" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/payments/razorpay", { method: "PUT", body: f }); await Promise.all(fresh()); setF({ ...f, keyId: f.keyId.trim(), keySecret: "", webhookSecret: "" }); setMade(false); toast(f.on ? "Razorpay is connected" : "Razorpay saved, payments off"); }); }}>
    <Switch label="Take payments with Razorpay" hint={boss ? "When this is off, nobody can buy a plan. Payments already started still count." : "Only a super administrator can change this."} checked={f.on} disabled={!boss} onChange={(on) => setF({ ...f, on })} />
    <Field label="Key ID" hint="In Razorpay: Account & Settings, then API Keys" error={fieldError("keyId")}>{(a) => <input {...a} className="field" autoComplete="off" spellCheck={false} placeholder="rzp_test_" value={f.keyId} disabled={!boss} required onChange={(e) => setF({ ...f, keyId: e.target.value })} />}</Field>
    <Field label="Key secret" hint={s.hasSecret && same ? "Saved. Leave empty to keep it" : "Razorpay shows this once, when you create the key"} error={fieldError("keySecret")}>{(a) => <input {...a} type="password" className="field" autoComplete="new-password" value={f.keySecret} disabled={!boss} required={!(s.hasSecret && same)} onChange={(e) => setF({ ...f, keySecret: e.target.value })} />}</Field>
    {boss && <><div className="grid gap-4 border-t-2 border-line pt-6"><div><h3 className="text-lg">Webhook</h3><p className="mt-1 text-mute">This tells the site about a payment even if the member closes the page straight after paying. In Razorpay, add a webhook with this address and secret, for the event payment_link.paid.{!s.publicSite && " It only works once your site has a public https:// address. You can skip it until then."}</p></div>
      <div className="flex items-center gap-3 rounded-2xl bg-pink-soft py-2 pl-4 pr-2"><span className="min-w-0 flex-1 break-all text-sm font-medium">{s.webhookUrl}</span><button type="button" onClick={() => copy(s.webhookUrl, "Address")} aria-label="Copy webhook address" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-pink-mid"><Copy className="size-5" /></button></div>
      <Field label="Webhook secret" hint={made ? "Copy this into Razorpay now. It isn't shown again after you save." : s.hasWebhook ? "Saved. Leave empty to keep it" : "Use the same secret in Razorpay"} error={fieldError("webhookSecret")}>{(a) => <input {...a} type={made ? "text" : "password"} className="field" autoComplete="new-password" spellCheck={false} value={f.webhookSecret} onChange={(e) => { setMade(false); setF({ ...f, webhookSecret: e.target.value }); }} />}</Field>
      <div className="flex flex-wrap gap-3"><Button tone="line" className="btn-sm" onClick={make}>Create a secret</Button>{made && <Button tone="line" className="btn-sm" onClick={() => copy(f.webhookSecret, "Secret")}><Copy className="size-4" />Copy secret</Button>}</div></div>
      {error && !fieldError(error.field ?? "") && <Alert>{error.message}</Alert>}
      <div className="flex flex-wrap gap-3"><Button type="submit" busy={busy}>{f.on ? "Check and save" : "Save"}</Button>{s.saved && <Button tone="line" onClick={() => setRemove(true)}>Remove keys</Button>}</div></>}
    <Modal open={remove} onClose={() => setRemove(false)} title="Remove the Razorpay keys?"><p>Members can't buy plans until you add keys again. Anyone paying right now may not get their plan.</p>{del.error && <div className="mt-4"><Alert>{del.error.message}</Alert></div>}<div className="mt-6 flex gap-3"><Button busy={del.busy} onClick={() => del.run(async () => { await api("/admin/payments/razorpay", { method: "DELETE" }); await Promise.all(fresh()); setRemove(false); toast("Razorpay keys removed"); })}>Remove keys</Button><Button tone="line" onClick={() => setRemove(false)}>Keep</Button></div></Modal></form>;
}

export function AdminPayments() {
  const me = useQuery<{ role: string }>({ queryKey: ["admin"], queryFn: () => api("/admin/auth/me") });
  const q = useQuery<Setup>({ queryKey: ["admin", "razorpay"], queryFn: () => api("/admin/payments/razorpay") });
  const pay = useQuery<{ received: number; rows: (PaymentRow & { member: string; ref: string | null })[] }>({ queryKey: ["admin", "payments"], queryFn: () => api("/admin/payments") });
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  if (!q.data || !me.data) return <Loading />;
  const s = q.data;
  return <><h1 className="text-4xl font-extrabold">Payments</h1>
    <p role="status" className={`mb-8 mt-6 max-w-2xl rounded-3xl p-5 font-medium ${s.mode === "razorpay" && !isTest(s.keyId) ? "bg-pink" : "bg-pink-soft"}`}>{s.mode === "razorpay" ? isTest(s.keyId) ? "Connected with Razorpay's test keys. No real money moves, and anyone can get a plan with a Razorpay test card. Switch to live keys before you open to the public." : "Connected. Members can pay with real money." : s.mode === "test" ? "Razorpay isn't on. On this computer, members see a pretend payment instead, and no money moves." : "Razorpay isn't on, so members can't buy a plan."}</p>
    <h2 className="mb-4 text-2xl">Razorpay</h2><RazorpayForm key={`${s.saved}${s.keyId}`} s={s} boss={me.data.role === "super_admin"} />
    <h2 className="mb-1 mt-12 text-2xl">Received</h2>{pay.error ? <Failed error={pay.error} retry={() => pay.refetch()} /> : !pay.data ? <Loading /> : <><p className="mb-4 text-mute">{money(pay.data.received)} received in total, before refunds and fees. Test payments aren't counted. Give refunds in Razorpay, then change the plan on the Members page.</p>
      {!pay.data.rows.length ? <p className="border-t-2 border-line py-6 font-medium">No payments yet</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead><tr className="border-b-2 border-ink">{["Date", "Member", "Plan", "Amount", "Status", "Razorpay payment"].map((h) => <th key={h} className="py-3 pr-4 font-semibold">{h}</th>)}</tr></thead><tbody>{pay.data.rows.map((r) => <tr key={r.id} className="border-b-2 border-line"><td className="py-3 pr-4">{dayOf(r.at)}</td><td className="pr-4 font-semibold">{r.member}</td><td className="pr-4">{r.plan}</td><td className="pr-4 tabular-nums">{money(r.amount)}</td><td className="pr-4">{STATUS[r.status]}{r.test && " (test)"}</td><td className="text-mute">{r.ref ?? "None"}</td></tr>)}</tbody></table></div>}</>}</>;
}
