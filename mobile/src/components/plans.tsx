import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { dayOf, money, rank, settle, type Billing, type Plan } from "@shared/plans";
import { openBrowserAsync } from "expo-web-browser";
import { api } from "@/lib/api";
import { useBilling } from "@/lib/data";
import { C, SHADOW } from "@/lib/theme";
import { Mark } from "./mark";
import { Alert, Btn, Dialog, Failed, H, Loading, Page, Panel, Row, T, toast, useAction } from "./ui";

const STATUS = { created: "Not finished", paid: "Paid", expired: "Expired", failed: "Didn't start" };
function PlanCard({ p, b, onPay }: { p: Plan; b: Billing; onPay: (id: string, test: boolean) => void }) {
  const { busy, error, run } = useAction(), qc = useQueryClient(), held = b.plans.find((x) => x.id === b.current.id)!;
  const mine = p.id === held.id, until = b.current.until, dark = p.id === "pro", lower = rank(p.id) < rank(held.id), endless = held.id !== "free" && !until, fg = dark ? C.paper : C.ink, soft = dark ? "rgba(255,255,255,.75)" : C.mute;
  const canBuy = p.id !== "free" && p.onSale && !!b.mode && !lower && !(mine && endless);
  const extra = canBuy && !mine && until ? Math.floor(settle(0, { id: held.id, until: +new Date(until) - Date.now(), daily: held.price / held.days }, { id: p.id, days: p.days, amount: p.price }).until! / 86_400_000 - p.days) : 0;
  const buy = () => run(async () => {
    const { url } = await api<{ url: string }>("/billing/checkout", { body: { plan: p.id } }), test = /[?&]test=([^&]+)/.exec(url)?.[1];
    await qc.invalidateQueries({ queryKey: ["billing"] });
    if (test) return onPay(test, true);
    // Razorpay's own page, in the browser. When it closes, the server asks Razorpay whether the money arrived.
    const latest = qc.getQueryData<Billing>(["billing"])?.payments[0]?.id ?? ""; onPay(latest, false); await openBrowserAsync(url); await qc.invalidateQueries({ queryKey: ["billing"] });
  });
  return <View style={{ borderRadius: 32, padding: 24, marginBottom: 20, backgroundColor: dark ? C.ink : C.paper, ...SHADOW }}><Row style={{ minHeight: 32, justifyContent: "space-between" }}><H size={24} color={fg}>{p.name}</H>{mine && <View style={{ borderRadius: 99, backgroundColor: C.pink, paddingHorizontal: 12, paddingVertical: 4 }}><T w={600} size={14}>Your plan</T></View>}</Row>
    <Row gap={6} style={{ marginTop: 14, alignItems: "baseline" }}><H size={36} color={fg}>{p.price ? money(p.price) : "₹0"}</H>{p.price > 0 && <T color={soft}>for {p.days} days</T>}</Row>
    <View style={{ gap: 10, marginTop: 18, marginBottom: 20 }}>{[p.limit ? `${p.limit} likes and passes at a time` : "Unlimited likes and passes", p.limit ? `Then ${p.hours} hours until the next ${p.limit}` : "No waiting", "Chat, voice and video calls"].map((x) => <Row key={x} gap={10}><Check size={20} color={C.pink} /><T color={fg} style={{ flex: 1 }}>{x}</T></Row>)}</View>
    <View style={{ gap: 12 }}>{mine && p.id !== "free" && <T size={14} color={soft}>{until ? `Yours until ${dayOf(until)}` : "Yours with no end date"}</T>}{extra > 0 && <T size={14} color={soft}>Your time left on {held.name} adds {extra} {extra === 1 ? "day" : "days"}.</T>}{canBuy && <Btn tone={dark ? "pink" : "black"} busy={busy} onPress={buy}>{mine ? `Add ${p.days} days` : `Get ${p.name}`}</Btn>}{error && <Alert>{error.message}</Alert>}</View></View>;
}
function TestPay({ id, b, onClose }: { id: string; b: Billing; onClose: () => void }) {
  const { busy, error, run } = useAction(), qc = useQueryClient(), pay = b.payments.find((p) => p.id === id && p.test && p.status === "created");
  return <Dialog open={!!pay && b.mode === "test"} onClose={onClose} title="Test payment" footer={pay && <><Btn tone="pink" busy={busy} style={{ flex: 1.4, paddingHorizontal: 8 }} onPress={() => run(async () => { await api("/billing/test", { body: { paymentId: id } }); await Promise.all(["billing", "quota"].map((k) => qc.invalidateQueries({ queryKey: [k] }))); toast(`You're on ${pay.plan}`); onClose(); })}>{`Pay ${money(pay.amount)} (test)`}</Btn><Btn tone="line" style={{ flex: 1, paddingHorizontal: 8 }} onPress={onClose}>Cancel</Btn></>}>{pay && <><T>This stands in for the real payment page while the site runs on your computer. No money moves.</T><Row style={{ justifyContent: "space-between", backgroundColor: C.pinkSoft, borderRadius: 16, padding: 20, marginTop: 20 }}><T w={600}>{pay.plan}</T><T w={600}>{money(pay.amount)}</T></Row>{error && <View style={{ marginTop: 16 }}><Alert>{error.message}</Alert></View>}</>}</Dialog>;
}
export function Plans() {
  const [watch, setWatch] = useState(""), [test, setTest] = useState(""), q = useBilling(watch), qc = useQueryClient(), b = q.data, back = b?.payments.find((p) => p.id === watch), paid = back?.status === "paid";
  useEffect(() => { if (paid) void qc.invalidateQueries({ queryKey: ["quota"] }); }, [paid, qc]);
  return <Page><T color={C.mute} style={{ marginBottom: 24 }}>Pay once for a set number of days. Nothing renews by itself, and you go back to Free when the time is up.</T>
    {q.error && !b ? <Failed error={q.error} retry={() => q.refetch()} /> : !b ? <Loading /> : <>
      {back && <Row gap={16} accessibilityLiveRegion="polite" style={{ marginBottom: 24, borderRadius: 24, padding: 20, backgroundColor: paid ? C.pink : C.pinkMid }}><Mark loading={back.status === "created"} w={40} /><T w={500} style={{ flex: 1 }}>{paid ? `Payment received. ${back.plan} is ready to use.` : back.status === "created" ? "Waiting for your payment to be confirmed. This usually takes a few seconds." : "This payment wasn't completed. You haven't been moved to a new plan."}</T></Row>}
      {!b.mode && <View style={{ marginBottom: 24, borderRadius: 24, padding: 20, backgroundColor: C.pinkMid }}><T w={500}>Paid plans aren't on sale yet.</T></View>}
      {b.plans.filter((p) => p.onSale || p.id === b.current.id).map((p) => <PlanCard key={p.id} p={p} b={b} onPay={(id, t) => (t ? setTest : setWatch)(id)} />)}
      {b.payments.length > 0 && <Panel title="Your payments">{b.payments.map((p) => <View key={p.id} style={{ borderTopWidth: 2, borderColor: C.line, paddingVertical: 12, gap: 2 }}><Row style={{ justifyContent: "space-between" }}><T w={600}>{p.plan}{p.test && " (test)"}</T><T>{money(p.amount)}</T></Row><Row style={{ justifyContent: "space-between" }}><T size={14} color={C.mute}>{dayOf(p.at)}</T><T size={14} w={500}>{STATUS[p.status]}</T></Row></View>)}</Panel>}
      <TestPay id={test} b={b} onClose={() => setTest("")} /></>}</Page>;
}
