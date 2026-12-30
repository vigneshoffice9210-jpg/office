"use client";
import { BadgeCheck, EyeOff, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeartScene } from "./heart-scene";

export function Hero() {
  const router = useRouter(), [email, setEmail] = useState("");
  return (
    <section className="studio relative overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center px-5 pb-14 sm:px-8 lg:min-h-[min(calc(100svh-5rem),860px)] lg:grid-cols-[1fr_1.15fr] lg:pb-0">
        <div className="relative z-10 order-2 text-center lg:order-1 lg:text-left">
          <h1 className="text-[2.700rem] font-extrabold leading-[1.02] sm:text-6xl xl:text-[4.700rem]">Where careers meet connections.</h1>
          <p className="mx-auto mt-5 max-w-lg text-lg text-mute sm:text-xl lg:mx-0">Dating for people with a work email. Match with someone outside your office, then chat or call.</p>
          <form onSubmit={(e) => { e.preventDefault(); router.push(`/register${email ? `?email=${encodeURIComponent(email)}` : ""}`); }} className="mx-auto mt-8 flex max-w-lg flex-col gap-2.5 sm:flex-row sm:rounded-full sm:bg-paper sm:p-2 sm:shadow-[var(--shadow-soft)] lg:mx-0">
            <label htmlFor="hero-email" className="sr-only">Work email</label>
            <input id="hero-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="min-h-13 w-full min-w-0 rounded-full bg-paper px-6 placeholder:text-mute max-sm:shadow-[var(--shadow-soft)]" />
            <button className="btn btn-pink min-h-13">Join with work email</button>
          </form>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[.95rem] font-medium lg:justify-start">{([[BadgeCheck, "Company emails only"], [EyeOff, "Hidden from employers"], [Video, "Voice and video calls"]] as const).map(([Icon, t]) => <li key={t} className="flex items-center gap-2"><Icon className="size-5 text-pink" aria-hidden />{t}</li>)}</ul>
        </div>
        <HeartScene mode="hero" on="light" className="order-1 -mx-5 h-[400px] sm:h-[520px] lg:order-2 lg:-mr-16 lg:h-[min(calc(100svh-5rem),860px)]" />
      </div>
    </section>
  );
}
