"use client";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Mark, Logo } from "./mark";

const NAV = [["How it works", "/how-it-works"], ["Safety", "/safety"], ["About", "/about"]] as const;
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-paper/95 backdrop-blur-xl"><div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8">
      <Link href="/" aria-label="OfficeCrush home" className="rounded-lg"><Logo /></Link>
      <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
        {NAV.map(([l, h]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined} className="font-medium underline-offset-8 decoration-pink decoration-[3px] hover:underline aria-[current=page]:underline">{l}</Link>)}
        <Link href="/login" className="font-medium underline-offset-8 decoration-pink decoration-[3px] hover:underline">Log in</Link>
        <Link href="/register" className="btn btn-black btn-sm">Join</Link>
      </nav>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} className="grid size-12 place-items-center rounded-full bg-ink text-paper md:hidden">{open ? <X /> : <Menu />}</button>
    </div>
      <AnimatePresence>{open && <motion.nav id="mobile-nav" aria-label="Main" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="absolute inset-x-3 top-20 grid gap-1 rounded-[28px] bg-ink p-5 text-paper md:hidden">
        {[...NAV, ["Log in", "/login"] as const].map(([l, h]) => <Link key={h} href={h} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 font-display text-2xl font-bold">{l}</Link>)}
        <Link href="/register" onClick={() => setOpen(false)} className="btn btn-pink mt-3">Join with work email</Link></motion.nav>}</AnimatePresence>
    </header>
  );
}
export const SiteFooter = () => (
  <footer className="overflow-hidden bg-ink text-paper"><div className="mx-auto grid max-w-7xl gap-12 px-5 pt-16 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
    <div><Logo /><p className="mt-4 max-w-xs text-white/75">For people aged 18 and over with a company email. Employers can't see who has joined.</p></div>
    {[["Service", [...NAV]], ["Your rights", [["Privacy", "/privacy"], ["Terms", "/terms"], ["Get help", "/safety#help"]]]].map(([t, links]) => (
      <nav key={t as string} aria-label={t as string}><h2 className="text-lg">{t as string}</h2><ul className="mt-3 grid gap-1">{(links as [string, string][]).map(([l, h]) => <li key={h}><Link href={h} className="inline-block py-1.5 text-white/75 hover:text-pink">{l}</Link></li>)}</ul></nav>
    ))}</div>
    <p aria-hidden className="mt-16 select-none whitespace-nowrap bg-gradient-to-b from-pink to-ink bg-clip-text text-center font-display text-[17.500vw] font-extrabold leading-[.8] tracking-[-.06em] text-transparent">OfficeCrush</p>
  </footer>
);
export function Prose({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return <main className="mx-auto max-w-3xl px-5 pb-24 pt-12 sm:px-8 sm:pt-20"><h1 className="text-5xl font-extrabold sm:text-6xl">{title}</h1><p className="mt-5 text-xl text-mute">{intro}</p>
    <div className="mt-12 grid gap-5 [&_h2]:mt-7 [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_li]:marker:text-pink [&_ul]:grid [&_ul]:gap-2">{children}</div></main>;
}
