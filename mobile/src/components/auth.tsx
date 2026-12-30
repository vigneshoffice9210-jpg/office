import { router } from "expo-router";
import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import Animated, { FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { openSite } from "@/lib/data";
import { C, WIDE } from "@/lib/theme";
import { Mark } from "./mark";
import { Alert, Btn, DateField, Email, Field, H, Input, Link, Password, Row, T, toast, useAction } from "./ui";

function Frame({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  const i = useSafeAreaInsets();
  return <KeyboardAwareScrollView bottomOffset={32} keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: C.paper }} contentContainerStyle={[WIDE, { maxWidth: 480, paddingHorizontal: 20, paddingTop: i.top + 32, paddingBottom: i.bottom + 40 }]}><Mark w={56} style={{ marginBottom: 28 }} />
    <Animated.View key={title} entering={FadeInRight.duration(220)}><H w="d800" size={36}>{title}</H>{intro && <T color={C.mute} style={{ marginTop: 12 }}>{intro}</T>}<View style={{ marginTop: 32, gap: 20 }}>{children}</View></Animated.View></KeyboardAwareScrollView>;
}
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);
/** Nothing from a previous login may show under a new one. */
const useEnter = () => { const qc = useQueryClient(); return (to: "/discover" | "/onboarding") => { qc.clear(); if (router.canDismiss()) router.dismissAll(); router.replace(to); }; };

export function Register({ initialEmail }: { initialEmail: string }) {
  const [step, setStep] = useState(0), [f, setF] = useState({ name: "", email: initialEmail, code: "", password: "", dob: "", accept: false }), { busy, error, run, setError, fieldError } = useAction(), [resent, setResent] = useState(false), enter = useEnter();
  const set = (k: keyof typeof f) => (v: string | boolean) => { setF((x) => ({ ...x, [k]: v })); if (error) setError(null); }, register = () => api("/auth/register", { body: { email: f.email } });
  const general = error && !["name", "password", "dob"].some(fieldError) && <Alert>{error.message}</Alert>;
  const start = () => run(async () => { await register(); setStep(1); }), confirm = () => run(async () => { await api("/auth/verify-otp", { body: { email: f.email, code: f.code } }); setStep(2); });
  if (step === 0) return <Frame title="Start with your work email" intro="That's all we need to start. We send a code to check it's yours, and we never tell your employer.">
    <Field label="Work email" hint="Use your company domain. Gmail, Yahoo and other personal emails aren't accepted."><Email autoFocus placeholder="you@company.com" value={f.email} onChangeText={set("email")} onSubmitEditing={start} returnKeyType="go" /></Field>{general}<Btn busy={busy} disabled={!f.email.trim()} onPress={start}>Send my code</Btn>
    <Row gap={6}><T color={C.mute}>Already a member?</T><Link onPress={() => router.replace("/login")}>Log in</Link></Row></Frame>;
  if (step === 1) return <Frame title="Check your inbox" intro={`We sent a 6-digit code to ${f.email}. It works for 10 minutes.`}>
    <Field label="6-digit code"><Input code autoFocus accessibilityLabel="6-digit code" value={f.code} onChangeText={(v) => set("code")(digits(v))} /></Field>{general}<Btn busy={busy} disabled={f.code.length !== 6} onPress={confirm}>Confirm code</Btn>
    <Row gap={20} style={{ flexWrap: "wrap" }}><Link disabled={busy} onPress={() => run(async () => { await register(); setResent(true); })}>{resent ? "Sent. Send another" : "Send a new code"}</Link><Link onPress={() => { setError(null); setStep(0); }}>Change email</Link></Row></Frame>;
  return <Frame title="Secure your account" intro="Your email is confirmed. Three more details and you're in.">
    <Field label="First name" hint="This is the name people see." error={fieldError("name")}><Input accessibilityLabel="First name" autoComplete="given-name" textContentType="givenName" maxLength={40} value={f.name} onChangeText={set("name")} invalid={!!fieldError("name")} /></Field>
    <Field label="Password" hint="At least 10 characters. A few unrelated words works well." error={fieldError("password")}><Password fresh value={f.password} onChangeText={set("password")} /></Field>
    <Field label="Date of birth" hint="People see your age, never the date. You can't change this later." error={fieldError("dob")}><DateField label="Date of birth" value={f.dob} onChange={set("dob")} invalid={!!fieldError("dob")} /></Field>
    <Row style={{ alignItems: "flex-start" }}><Pressable accessibilityRole="checkbox" accessibilityState={{ checked: f.accept }} accessibilityLabel="I'm 18 or over, and I accept the terms and privacy policy" hitSlop={12} onPress={() => set("accept")(!f.accept)} style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: f.accept ? C.pink : C.paper, alignItems: "center", justifyContent: "center" }}>{f.accept && <Check size={18} strokeWidth={3} color={C.ink} />}</Pressable>
      <T style={{ flex: 1 }} onPress={() => set("accept")(!f.accept)}>I'm 18 or over, and I accept the <T w={600} accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => openSite("/terms")}>terms</T> and <T w={600} accessibilityRole="link" style={{ textDecorationLine: "underline" }} onPress={() => openSite("/privacy")}>privacy policy</T>.</T></Row>
    {general}<Btn busy={busy} onPress={() => run(async () => { await api("/auth/complete", { body: { name: f.name, password: f.password, dob: f.dob, accept: f.accept } }); enter("/onboarding"); })}>Create my account</Btn></Frame>;
}
export function Login() {
  const [f, setF] = useState({ email: "", password: "" }), { busy, error, run } = useAction(), enter = useEnter(), go = () => run(async () => { await api("/auth/login", { body: f }); enter("/discover"); });
  return <Frame title="Welcome back"><Field label="Work email"><Email value={f.email} onChangeText={(email) => setF({ ...f, email })} /></Field><Field label="Password"><Password value={f.password} onChangeText={(password) => setF({ ...f, password })} onSubmitEditing={go} returnKeyType="go" /></Field>
    {error && <Alert>{error.message}</Alert>}<Btn busy={busy} disabled={!f.email.trim() || !f.password} onPress={go}>Log in</Btn><Row style={{ flexWrap: "wrap", justifyContent: "space-between" }}><Link onPress={() => router.push("/forgot")}>Forgot your password?</Link><Link onPress={() => router.replace("/register")}>Create an account</Link></Row></Frame>;
}
export function Forgot() {
  const [sent, setSent] = useState(false), [f, setF] = useState({ email: "", code: "", password: "" }), { busy, error, run } = useAction();
  if (!sent) return <Frame title="Reset your password" intro="Enter your work email and we'll send a code."><Field label="Work email"><Email autoFocus value={f.email} onChangeText={(email) => setF({ ...f, email })} /></Field>{error && <Alert>{error.message}</Alert>}<Btn busy={busy} disabled={!f.email.trim()} onPress={() => run(async () => { await api("/auth/forgot-password", { body: { email: f.email } }); setSent(true); })}>Send my code</Btn></Frame>;
  return <Frame title="Choose a new password" intro={`If ${f.email} has an account, a code is on its way.`}><Field label="6-digit code"><Input code accessibilityLabel="6-digit code" value={f.code} onChangeText={(v) => setF({ ...f, code: digits(v) })} /></Field><Field label="New password" hint="At least 10 characters. You'll be logged out everywhere else."><Password fresh value={f.password} onChangeText={(password) => setF({ ...f, password })} /></Field>
    {error && <Alert>{error.message}</Alert>}<Btn busy={busy} disabled={f.code.length !== 6 || !f.password} onPress={() => run(async () => { await api("/auth/reset-password", { body: f }); toast("Password changed. Log in with the new one"); router.replace("/login"); })}>Save new password</Btn></Frame>;
}
