"use client";
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useTransform } from "motion/react";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { HeartScene } from "./heart-scene";
import { Mark } from "./mark";
import { Tilt } from "./tilt";

const PEOPLE = [["Ava", 29, "Product designer"], ["Leo", 33, "Tax adviser"], ["Noor", 27, "Data analyst"], ["Sam", 35, "Architect"], ["Ingrid", 31, "Lawyer"], ["Mei", 28, "Engineer"], ["Tara", 30, "Recruiter"], ["Dev", 26, "Accountant"], ["Rosa", 34, "Researcher"], ["Kim", 32, "Buyer"]] as const;
const STEP = 360 / PEOPLE.length;

/** A ring of office passes in 3D. It turns by itself; drag or use the arrow keys to spin it. */
export function PassRing() {
  const angle = useMotionValue(0), speed = useRef(0), held = useRef(false), lastX = useRef(0), still = useReducedMotion(), ref = useRef<HTMLDivElement>(null);
  useAnimationFrame((_, dt) => { if (held.current) return; const s = Math.min(dt, 50) / 16.7; speed.current *= Math.pow(0.95, s); const idle = still ? 0 : -0.1; if (Math.abs(speed.current) > 0.002 || idle) angle.set(angle.get() + (idle + speed.current) * s); });
  const transform = useTransform(angle, (a) => `translateZ(calc(var(--r) * -1)) rotateX(-4deg) rotateY(${a}deg)`);
  return (
    <section className="overflow-hidden bg-ink py-20 text-paper sm:py-28"><div className="mx-auto max-w-3xl px-5 text-center"><h2 className="text-4xl font-extrabold sm:text-6xl">Meet someone who isn't in your next meeting.</h2></div>
      <div ref={ref} tabIndex={0} role="group" aria-label="Example members. Use the left and right arrow keys to turn." onKeyDown={(e) => { if (e.key === "ArrowLeft") speed.current += 2; if (e.key === "ArrowRight") speed.current -= 2; }}
        onPointerDown={(e) => { held.current = true; lastX.current = e.clientX; speed.current = 0; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (!held.current) return; const d = (e.clientX - lastX.current) * 0.22; lastX.current = e.clientX; speed.current = d; angle.set(angle.get() + d); }} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}
        className="mx-auto mt-14 h-[330px] cursor-grab touch-pan-y select-none [--r:330px] [--w:180px] [perspective:1100px] active:cursor-grabbing sm:h-[430px] sm:[--r:480px] sm:[--w:250px]">
        <motion.div style={{ transform }} className="relative mx-auto h-full w-[var(--w)] [transform-style:preserve-3d]">{PEOPLE.map(([n, a, job], i) => (
          <figure key={n} style={{ transform: `rotateY(${i * STEP}deg) translateZ(var(--r))` }} className="absolute inset-x-0 top-0 [transform-style:preserve-3d]"><div className="pass !rounded-[26px] !shadow-none ring-1 ring-white/20 [backface-visibility:hidden]"><img src={`/portraits/${i + 1}.webp`} alt="" draggable={false} className="aspect-[4/5] w-full object-cover" /><figcaption className="bg-paper px-4 py-3 text-ink"><span className="block font-display text-lg font-bold leading-tight sm:text-xl">{n}, {a}</span><span className="text-sm text-mute">{job}</span></figcaption></div>
            <div aria-hidden className="absolute inset-0 grid place-items-center rounded-[26px] bg-[#1c1318] [backface-visibility:hidden] [transform:rotateY(180deg)]"><Mark className="w-16" /></div></figure>))}</motion.div>
      </div><p className="mt-10 px-5 text-center text-sm text-white/70">Drag to spin. These are illustrated examples, not real members.</p></section>
  );
}

/** Two passes turn from facing away to facing each other as the section scrolls in. */
export function MatchScene() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start 0.95", "center 0.68"] });
  const xl = useTransform(p, [0, 1], ["-45%", "0%"]), xr = useTransform(p, [0, 1], ["45%", "0%"]), yl = useTransform(p, [0, 1], [-70, 24]), yr = useTransform(p, [0, 1], [70, -24]);
  const pop = useTransform(p, [0.72, 0.92, 1], [0, 1.15, 1]);
  return (
    <section className="overflow-hidden"><div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:py-32">
      <div><h2 className="text-4xl font-extrabold sm:text-6xl">It takes two to open a chat.</h2><p className="mt-6 max-w-lg text-lg text-mute">Like someone and nothing happens until they like you back. No messages from strangers, and no awkward glances in the lift: people on your own email domain are left out unless you choose to include them.</p><Link href="/how-it-works" className="btn btn-black mt-8">See how it works</Link></div>
      <div ref={ref} className="relative mx-auto flex w-full max-w-xl justify-center gap-3 px-2 pb-16 pt-6 [perspective:1100px]">
        {([[6, xl, yl], [4, xr, yr]] as const).map(([img, x, rotateY]) => <motion.div key={img} style={{ x, rotateY }} className="pass w-[46%] self-start"><img src={`/portraits/${img}.webp`} alt="" className="w-full" /></motion.div>)}
        <motion.div style={{ scale: pop }} className="absolute bottom-4 left-1/2 -ml-16 grid size-32 place-items-center rounded-full bg-paper shadow-[var(--shadow-soft)]"><Mark className="w-18" /></motion.div>
      </div></div></section>
  );
}

export function CallScene() {
  const [mic, setMic] = useState(true), [cam, setCam] = useState(true);
  const b = (on: boolean) => `grid size-14 place-items-center rounded-full ${on ? "bg-ink/85 text-paper" : "bg-paper text-ink"}`;
  return (
    <section className="studio"><div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:py-32">
      <Tilt max={14} className="mx-auto w-full max-w-[330px]"><div className="relative rounded-[52px] bg-ink p-3 shadow-[0_60px_80px_-30px_rgb(120_0_60/.55)] ring-1 ring-white/30"><div className="relative overflow-hidden rounded-[42px]"><img src="/portraits/11.webp" alt="" className="aspect-[9/17] w-full object-cover" /><p className="absolute inset-x-0 top-5 mx-auto w-fit rounded-full bg-ink/85 px-5 py-1.5 text-center font-semibold text-paper">Arjun <span className="tabular-nums text-white/75">4:12</span></p></div>
        <div className="absolute -right-3 bottom-32 w-28 overflow-hidden rounded-3xl bg-ink shadow-[0_24px_40px_-12px_rgb(0_0_0/.5)] ring-4 ring-paper [transform:translateZ(60px)] sm:-right-12 sm:w-32">{cam ? <img src="/portraits/12.webp" alt="" className="aspect-[4/5] w-full object-cover" /> : <div className="grid aspect-[4/5] place-items-center text-paper"><VideoOff aria-hidden /></div>}</div>
        <div className="absolute inset-x-0 bottom-9 flex justify-center gap-3 [transform:translateZ(40px)]"><button onClick={() => setMic(!mic)} aria-pressed={!mic} aria-label="Try the mute button" className={b(mic)}>{mic ? <Mic /> : <MicOff />}</button><button onClick={() => setCam(!cam)} aria-pressed={!cam} aria-label="Try the camera button" className={b(cam)}>{cam ? <Video /> : <VideoOff />}</button><span aria-hidden className="btn-pink grid size-14 place-items-center rounded-full"><PhoneOff /></span></div></div></Tilt>
      <div><h2 className="text-4xl font-extrabold sm:text-6xl">Hear the voice before you book the table.</h2><p className="mt-6 max-w-lg text-lg text-mute">Voice and video calls work in your browser once you've matched. Nobody needs your phone number, and calls are never recorded.</p></div>
    </div></section>
  );
}

export const JoinScene = () => (
  <section className="on-pink relative overflow-hidden bg-[radial-gradient(circle_at_78%_50%,#ff8abb,#ff2e88_55%)]"><div className="mx-auto grid max-w-7xl items-center gap-4 px-5 py-14 sm:px-8 md:grid-cols-[1.3fr_1fr]"><div><h2 className="max-w-2xl text-4xl font-extrabold sm:text-6xl">Your lunch break could get interesting.</h2><Link href="/register" className="btn btn-black mt-8 min-h-14 px-8 text-lg">Join with work email</Link></div><HeartScene mode="heart" on="pink" className="h-72 sm:h-96" /></div></section>
);
