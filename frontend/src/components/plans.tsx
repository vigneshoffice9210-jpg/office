"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { dayOf, money, rank, settle, type Billing, type Plan } from "@shared/plans";
import { api } from "./api";
import { Loading, Mark } from "./mark";
import { useToast } from "./providers";
import { Alert, Button, Failed, Modal, useAction } from "./ui";

export const useBilling = (watch = "") => useQuery<Billing>({ queryKey: ["billing"], queryFn: () => api("/billing"), refetchInterval: (q) => (watch && q.state.data?.payments.some((p) => p.id === watch && p.status === "created") ? 6000 : false) });
export const STATUS = { created: "Not finished", paid: "Paid", expired: "Expired", failed: "Didn't start" };

function PlanCard({ p, b }: { p: Plan; b: Billing }) {
  const { busy, error, run } = useAction(), router = useRouter(), qc = useQueryClient(), held = b.plans.find((x) => x.id === b.current.id)!;
  const mine = p.id === held.id, until = b.current.until, dark = p.id === "pro", lower = rank(p.id) < rank(held.id), endless = held.id !== "free" && !until;
  const canBuy = p.id !== "free" && p.onSale && !!b.mode && !lower && !(mine && endless);
  const extra = canBuy && !mine && until ? Math.floor((settle(0, { id: held.id, until: +new Date(until) - Date.now(), daily: held.price / held.days }, { id: p.id, days: p.days, amount: p.price }).until! / 86_400_000) - p.days) : 0;
  const buy = () => run(async () => { const { url } = await api("/billing/checkout", { body: { plan: p.id } }); if (url.startsWith("/")) { await qc.invalidateQueries({ queryKey: ["billing"] }); router.push(url); } else location.assign(url); });
  return <li className={`flex flex-col rounded-[32px] p-6 shadow-[var(--shadow-soft)] ${dark ? "on-dark bg-ink text-paper" : "bg-paper"}`}>
    <div className="flex min-h-8 items-center justify-between gap-3"><h2 className="text-2xl">{p.name}</h2>{mine && <span className="rounded-full bg-pink px-3 py-1 text-sm font-semibold text-ink">Your plan</span>}</div>
    <p className="mt-4"><span className="font-display text-4xl font-bold tabular-nums">{p.price ? money(p.price) : "₹0"}</span>{p.price > 0 && <span className={dark ? "text-white/75" : "text-mute"}> for {p.days} days</span>}</p>
    <ul className="mb-6 mt-5 grid gap-2.5">{[p.limit ? `${p.limit} likes and passes at a time` : "Unlimited likes and passes", p.limit ? `Then ${p.hours} hours until the next ${p.limit}` : "No waiting", "Chat, voice and video calls"].map((x) => <li key={x} className="flex gap-2.5"><Check aria-hidden className="mt-0.5 size-5 shrink-0 text-pink" />{x}</li>)}</ul>
    <div className="mt-auto grid gap-3">{mine && p.id !== "free" && <p className={`text-sm ${dark ? "text-white/75" : "text-mute"}`}>{until ? `Yours until ${dayOf(until)}` : "Yours with no end date"}</p>}
      {extra > 0 && <p className={`text-sm ${dark ? "text-white/75" : "text-mute"}`}>Your time left on {held.name} adds {extra} {extra === 1 ? "day" : "days"}.</p>}
      {canBuy && <Button tone={dark ? "pink" : "black"} busy={busy} onClick={buy} className="w-full">{mine ? `Add ${p.days} days` : `Get ${p.name}`}</Button>}{error && <Alert>{error.message}</Alert>}</div></li>;
}

function TestPay({ id, b }: { id: string; b: Billing }) {
  const { busy, error, run } = useAction(), router = useRouter(), qc = useQueryClient(), toast = useToast(), pay = b.payments.find((p) => p.id === id && p.test && p.status === "created");
  const close = () => router.replace("/app/plans");
  return <Modal open={!!pay && b.mode === "test"} onClose={close} title="Test payment">{pay && <><p>This stands in for the real payment page while the site runs on your computer. No money moves.</p><p className="my-6 flex justify-between rounded-2xl bg-pink-soft p-5 font-semibold"><span>{pay.plan}</span><span>{money(pay.amount)}</span></p>{error && <div className="mb-4"><Alert>{error.message}</Alert></div>}
    <div className="flex flex-wrap gap-3"><Button tone="pink" busy={busy} onClick={() => run(async () => { await api("/billing/test", { body: { paymentId: id } }); await Promise.all(["billing", "quota"].map((k) => qc.invalidateQueries({ queryKey: [k] }))); toast(`You're on ${pay.plan}`); close(); })}>Pay {money(pay.amount)} (test)</Button><Button tone="line" onClick={close}>Cancel</Button></div></>}</Modal>;
}

export function PlansPage({ returned, testing }: { returned: string; testing: string }) {
  const q = useBilling(returned), qc = useQueryClient(), back = q.data?.payments.find((p) => p.id === returned), paid = back?.status === "paid";
  useEffect(() => { if (paid) qc.invalidateQueries({ queryKey: ["quota"] }); }, [paid, qc]);
  const b = q.data;
  return <div className="mx-auto max-w-6xl px-4 pb-12 md:px-8 md:py-10"><h1 className="text-3xl font-extrabold md:text-4xl">Plans</h1><p className="mb-6 mt-2 max-w-2xl text-mute">Pay once for a set number of days. Nothing renews by itself, and you go back to Free when the time is up.</p>
    {q.error && !b ? <Failed error={q.error} retry={() => q.refetch()} /> : !b ? <Loading /> : <>
      {back && <p role="status" className={`mb-6 flex items-center gap-4 rounded-3xl p-5 font-medium ${paid ? "bg-pink" : "bg-pink-soft"}`}><Mark loading={back.status === "created"} className="w-10 shrink-0" />{paid ? `Payment received. ${back.plan} is ready to use.` : back.status === "created" ? "Waiting for your payment to be confirmed. This usually takes a few seconds." : "This payment wasn't completed. You haven't been moved to a new plan."}</p>}
      {!b.mode && <p className="mb-6 rounded-3xl bg-pink-soft p-5 font-medium">Paid plans aren't on sale yet.</p>}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{b.plans.filter((p) => p.onSale || p.id === b.current.id).map((p) => <PlanCard key={p.id} p={p} b={b} />)}</ul>
      {b.payments.length > 0 && <section className="panel mt-8"><h2 className="mb-3 text-2xl">Your payments</h2><ul>{b.payments.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t-2 border-line py-3.5"><span className="font-semibold">{p.plan}{p.test && " (test)"}</span><span className="text-mute">{dayOf(p.at)}</span><span className="tabular-nums">{money(p.amount)}</span><span className="w-28 text-right font-medium">{STATUS[p.status]}</span></li>)}</ul></section>}
      <TestPay id={testing} b={b} /></>}</div>;
}
