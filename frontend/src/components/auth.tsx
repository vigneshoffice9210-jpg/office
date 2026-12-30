"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./api";
import { HeartScene } from "./heart-scene";
import { Mark } from "./mark";
import { Alert, Button, Field, useAction } from "./ui";

/** 3D heart on one side, the form on the other. */
export function AuthFrame({ title, intro, step = 0, children }: { title: string; intro?: string; step?: number; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-3 pb-16 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden min-h-[640px] overflow-hidden rounded-[40px] bg-[radial-gradient(circle_at_50%_40%,#3a1226,#000_70%)] lg:block"><HeartScene mode="heart" on="dark" className="absolute inset-0" /><p className="absolute inset-x-10 bottom-10 font-display text-3xl font-bold leading-tight text-paper">{["Two people. Two offices. One good conversation.", "We only email you a code. Your employer is never told.", "Hidden from your employer. Easy to leave whenever you like."][step]}</p></div>
      <div className="mx-auto w-full max-w-md px-2 py-8 sm:py-14"><Mark className="mb-7 w-14" />
        <AnimatePresence mode="wait" initial={false}><motion.div key={title} initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -28 }} transition={{ duration: .22 }}>
          <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>{intro && <p className="mt-3 text-mute">{intro}</p>}<div className="mt-8">{children}</div></motion.div></AnimatePresence></div>
    </main>
  );
}
const submit = (fn: () => void) => (e: React.FormEvent) => { e.preventDefault(); fn(); };
const CodeInput = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" className="field text-center font-display text-3xl font-bold tracking-[.4em] placeholder:text-line" />;

export function RegisterForm({ initialEmail }: { initialEmail: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: "", email: initialEmail, code: "", password: "", dob: "", accept: false });
  const { busy, error, run, setError, fieldError } = useAction();
  const [resent, setResent] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }); if (error) setError(null); };
  const register = () => api("/auth/register", { body: { email: f.email } });
  const general = error && !fieldError("name") && !fieldError("password") && !fieldError("dob") && <Alert>{error.message}</Alert>;

  if (step === 0) return (
    <AuthFrame title="Start with your work email" intro="That's all we need to start. We send a code to check it's yours, and we never tell your employer."><form className="grid gap-5" onSubmit={submit(() => run(async () => { await register(); setStep(1); }))}>
      <Field label="Work email" hint="Use your company domain. Gmail, Yahoo and other personal emails aren't accepted.">{(a) => <input {...a} autoFocus className="field" type="email" autoComplete="email" placeholder="you@company.com" value={f.email} onChange={set("email")} required />}</Field>
      {general}<Button type="submit" busy={busy}>Send my code</Button><p className="text-mute">Already a member? <Link className="link text-ink" href="/login">Log in</Link></p></form></AuthFrame>);
  if (step === 1) return (
    <AuthFrame step={1} title="Check your inbox" intro={`We sent a 6-digit code to ${f.email}. It works for 10 minutes.`}><form className="grid gap-5" onSubmit={submit(() => run(async () => { await api("/auth/verify-otp", { body: { email: f.email, code: f.code } }); setStep(2); }))}>
      <Field label="6-digit code">{(a) => <CodeInput {...a} autoFocus value={f.code} onChange={(e) => { setF({ ...f, code: e.target.value.replace(/\D/g, "") }); if (error) setError(null); }} required />}</Field>
      {general}<Button type="submit" busy={busy} disabled={f.code.length !== 6}>Confirm code</Button>
      <div className="flex flex-wrap gap-5"><button type="button" className="link" disabled={busy} onClick={() => run(async () => { await register(); setResent(true); })}>{resent ? "Sent. Send another" : "Send a new code"}</button><button type="button" className="link" onClick={() => { setError(null); setStep(0); }}>Change email</button></div></form></AuthFrame>);
  return (
    <AuthFrame step={2} title="Secure your account" intro="Your email is confirmed. Three more details and you're in."><form className="grid gap-5" onSubmit={submit(() => run(async () => { await api("/auth/complete", { body: { name: f.name, password: f.password, dob: f.dob, accept: f.accept } }); router.push("/onboarding/profile"); }))}>
      <Field label="First name" hint="This is the name people see." error={fieldError("name")}>{(a) => <input {...a} className="field" autoComplete="given-name" value={f.name} onChange={set("name")} required maxLength={40} />}</Field>
      <Field label="Password" hint="At least 10 characters. A few unrelated words works well." error={fieldError("password")}>{(a) => <input {...a} className="field" type="password" autoComplete="new-password" value={f.password} onChange={set("password")} required />}</Field>
      <Field label="Date of birth" hint="People see your age, never the date. You can't change this later." error={fieldError("dob")}>{(a) => <input {...a} className="field" type="date" autoComplete="bday" value={f.dob} onChange={set("dob")} required />}</Field>
      <label className="flex gap-3"><input type="checkbox" checked={f.accept} onChange={set("accept")} className="mt-1 size-5 shrink-0 accent-pink" /><span>I'm 18 or over, and I accept the <Link className="link" target="_blank" href="/terms">terms</Link> and <Link className="link" target="_blank" href="/privacy">privacy policy</Link>.</span></label>
      {general}<Button type="submit" busy={busy}>Create my account</Button></form></AuthFrame>);
}

export function LoginForm() {
  const router = useRouter();
  const [f, setF] = useState({ email: "", password: "" });
  const { busy, error, run } = useAction();
  return <AuthFrame step={1} title="Welcome back"><form className="grid gap-5" onSubmit={submit(() => run(async () => { await api("/auth/login", { body: f }); router.push("/app/discover"); }))}>
    <Field label="Work email">{(a) => <input {...a} className="field" type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />}</Field>
    <Field label="Password">{(a) => <input {...a} className="field" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />}</Field>
    {error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Log in</Button>
    <div className="flex flex-wrap justify-between gap-4"><Link className="link" href="/forgot-password">Forgot your password?</Link><Link className="link" href="/register">Create an account</Link></div></form></AuthFrame>;
}

export function ForgotForm() {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [f, setF] = useState({ email: "", code: "", password: "" });
  const { busy, error, run } = useAction();
  if (!sent) return <AuthFrame step={2} title="Reset your password" intro="Enter your work email and we'll send a code."><form className="grid gap-5" onSubmit={submit(() => run(async () => { await api("/auth/forgot-password", { body: { email: f.email } }); setSent(true); }))}>
    <Field label="Work email">{(a) => <input {...a} className="field" type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />}</Field>{error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Send my code</Button></form></AuthFrame>;
  return <AuthFrame step={2} title="Choose a new password" intro={`If ${f.email} has an account, a code is on its way.`}><form className="grid gap-5" onSubmit={submit(() => run(async () => { await api("/auth/reset-password", { body: f }); router.push("/login"); }))}>
    <Field label="6-digit code">{(a) => <CodeInput {...a} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.replace(/\D/g, "") })} required />}</Field>
    <Field label="New password" hint="At least 10 characters. You'll be logged out everywhere else.">{(a) => <input {...a} className="field" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />}</Field>
    {error && <Alert>{error.message}</Alert>}<Button type="submit" busy={busy}>Save new password</Button></form></AuthFrame>;
}

