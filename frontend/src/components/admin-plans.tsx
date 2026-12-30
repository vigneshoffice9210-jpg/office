"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import type { Billing, Plan } from "@shared/plans";
import { api } from "./api";
import { Loading } from "./mark";
import { useToast } from "./providers";
import { Alert, Button, Failed, Field, Switch, useAction } from "./ui";

function PlanForm({ p, boss }: { p: Plan; boss: boolean }) {
  const free = p.id === "free", { busy, error, run, fieldError } = useAction(), qc = useQueryClient(), toast = useToast();
  const [f, setF] = useState({ name: p.name, price: String(p.price / 100), days: String(p.days), limit: String(p.limit || 100), hours: String(p.hours), capped: p.limit > 0, onSale: p.onSale });
  const num = (k: "price" | "days" | "limit" | "hours", label: string, min: number, max: number) => <Field label={label} error={fieldError(k)}>{(a) => <input {...a} type="number" min={min} max={max} className="field" value={f[k]} disabled={!boss} required onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>;
  return <form aria-label={`${p.name} plan`} className="grid content-start gap-5 rounded-3xl border-2 border-line p-6" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/admin/plans", { method: "PATCH", body: { id: p.id, name: f.name, price: Number(f.price), days: Number(f.days), limit: f.capped ? Number(f.limit) : 0, hours: Number(f.hours), onSale: f.onSale } }); await qc.invalidateQueries({ queryKey: ["admin", "plans"] }); toast(`${f.name} saved`); }); }}>
    <h2 className="text-2xl">{p.name}</h2><Field label="Name members see" error={fieldError("name")}>{(a) => <input {...a} className="field" maxLength={30} value={f.name} disabled={!boss} required onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
    {!free && <div className="grid grid-cols-2 gap-4">{num("price", "Price in rupees", 1, 100000)}{num("days", "Days", 1, 366)}</div>}
    <Switch label="Limit likes and passes" checked={f.capped} disabled={!boss} onChange={(capped) => setF({ ...f, capped })} />
    {f.capped && <div className="grid grid-cols-2 gap-4">{num("limit", "Likes and passes", 1, 1000)}{num("hours", "Hours to wait", 1, 168)}</div>}
    {!free && <Switch label="On sale" hint="When this is off, nobody new can buy it. People who have it keep it." checked={f.onSale} disabled={!boss} onChange={(onSale) => setF({ ...f, onSale })} />}
    {error && !fieldError(error.field ?? "") && <Alert>{error.message}</Alert>}{boss && <Button type="submit" busy={busy} className="justify-self-start">Save {p.name}</Button>}</form>;
}
export function AdminPlans() {
  const me = useQuery<{ role: string }>({ queryKey: ["admin"], queryFn: () => api("/admin/auth/me") });
  const q = useQuery<{ mode: Billing["mode"]; plans: Plan[] }>({ queryKey: ["admin", "plans"], queryFn: () => api("/admin/plans") });
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  if (!q.data || !me.data) return <Loading />;
  return <><h1 className="text-4xl font-extrabold">Plans</h1><p className="mt-2 max-w-2xl text-mute">New limits apply straight away to everyone on the plan. New prices apply to the next purchase; people keep the days they paid for.{me.data.role !== "super_admin" && " Only a super administrator can change plans."}</p>
    <p className="mt-6 max-w-2xl rounded-3xl bg-pink-soft p-5 font-medium">{q.data.mode === "razorpay" ? "Payments are on, through Razorpay." : q.data.mode === "test" ? "Buying a plan works, but only as a pretend payment on this computer." : "Members can't buy plans until Razorpay is on."} <Link href="/admin/payments" className="link">Payment settings</Link></p>
    <div className="mt-8 grid gap-5 lg:grid-cols-2">{q.data.plans.map((p) => <PlanForm key={p.id} p={p} boss={me.data!.role === "super_admin"} />)}</div></>;
}
