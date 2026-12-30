"use client";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useMotionValue, useTransform } from "motion/react";
import { SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { waitText, type Quota } from "@shared/quota";
import type { ProfileCard } from "@shared/types";
import { api, ApiFailure } from "./api";
import { DEFAULT_PREFERENCES, extrasOn, NO_EXTRAS } from "@shared/filters";
import { PreferencesForm } from "./filters";
import { useMyProfile } from "./forms";
import { Mark } from "./mark";
import { PassPhoto, PersonDetails, SafetyActions } from "./person";
import { useToast } from "./providers";
import { Tilt } from "./tilt";
import { keepQuota, showMatch, useMe } from "./shell";
import { Button, Empty, Failed, Modal } from "./ui";

type Action = "like" | "pass";
function SwipeCard({ p, exit, onSwipe }: { p: ProfileCard; exit: Action; onSwipe: (a: Action) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-10, 10]), rotateY = useTransform(x, [-300, 300], [-28, 28]);
  const like = useTransform(x, [30, 130], [0, 1]), pass = useTransform(x, [-130, -30], [1, 0]);
  const kiss = useTransform(x, [30, 130], [1.8, 1]);
  return (
    <motion.article aria-label={`${p.displayName}, ${p.age}`} drag="x" dragSnapToOrigin dragElastic={.9} dragConstraints={{ left: 0, right: 0 }} style={{ x, rotate, rotateY, touchAction: "pan-y" }}
      onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 120 || Math.abs(i.velocity.x) > 650) onSwipe(i.offset.x > 0 ? "like" : "pass"); }}
      initial={{ scale: .92, y: 26, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }}
      variants={{ gone: (a: Action) => ({ x: a === "like" ? 700 : -700, rotateY: a === "like" ? 75 : -75, rotate: a === "like" ? 16 : -16, opacity: 0, transition: { duration: .32 } }) }} exit="gone" custom={exit}
      className="absolute inset-0 cursor-grab active:cursor-grabbing">
      <Tilt className="size-full"><div className="pass size-full"><PassPhoto p={p}>
        <motion.div style={{ opacity: like, scale: kiss, rotate: -14 }} className="pointer-events-none absolute inset-0 z-[2] grid place-items-center"><Mark className="w-48" /></motion.div>
        <motion.div style={{ opacity: pass }} className="pointer-events-none absolute inset-0 z-[2] grid place-items-center"><span className="grid size-36 place-items-center rounded-full bg-paper"><X className="size-20" strokeWidth={3} /></span></motion.div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-ink via-ink/80 to-transparent px-6 pb-6 pt-20 text-paper">{p.outside && <p className="mb-2 inline-block rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink">Outside your filters</p>}<h2 className="text-3xl font-extrabold">{p.displayName}, {p.age}</h2><p className="mt-1 text-white/85">{[p.profession, p.city].filter(Boolean).join(" in ")}{p.isDemo && " (example profile)"}</p></div>
      </PassPhoto></div></Tilt>
    </motion.article>
  );
}

/** Shown when a free member has used all their likes and passes. */
function Wait({ quota, onReady }: { quota: Quota; onReady: () => void }) {
  const until = +new Date(quota.resetsAt!), [now, setNow] = useState(Date.now), ready = useRef(onReady); ready.current = onReady;
  useEffect(() => { const t = setInterval(() => { setNow(Date.now()); if (Date.now() > until) ready.current(); }, 5000); return () => clearInterval(t); }, [until]);
  const at = new Date(until), today = at.toDateString() === new Date(now).toDateString();
  return <Empty title={`That's your ${quota.limit} for now`} action={<><p role="timer" className="rounded-full bg-pink px-5 py-2.5 font-display text-lg font-bold">{waitText(until - now)} to go</p><div className="flex flex-wrap justify-center gap-3"><Link href="/app/plans" className="btn btn-black">Get more likes</Link><Link href="/app/matches" className="btn btn-line">Go to your chats</Link></div></>}>
    You can like or pass on {quota.limit} more people from {at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} {today ? "today" : at.toLocaleDateString([], { weekday: "long" })}. You can still chat with your matches.</Empty>;
}

export function Discover() {
  const me = useMe(), mine = useMyProfile(), qc = useQueryClient(), toast = useToast();
  const approved = me.data?.moderation === "approved";
  const quota = useQuery<Quota | null>({ queryKey: ["quota"], queryFn: () => api("/swipes"), enabled: approved, refetchInterval: (s) => (s.state.data?.left === 0 ? 60_000 : false) }), locked = quota.data?.left === 0;
  const q = useInfiniteQuery({ queryKey: ["discover"], queryFn: ({ pageParam }) => api<{ profiles: ProfileCard[]; cursor: string | null }>(`/discovery${pageParam ? `?cursor=${pageParam}` : ""}`), initialPageParam: null as string | null, getNextPageParam: (l) => l.cursor, enabled: approved && !quota.isPending && !locked, staleTime: Infinity, refetchOnWindowFocus: false });
  const [done, setDone] = useState<Set<string>>(new Set());
  const [last, setLast] = useState<Action>("like");
  const [filters, setFilters] = useState(false);
  const deck = (q.data?.pages.flatMap((p) => p.profiles) ?? []).filter((p) => !done.has(p.id));
  const top = deck[0];
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  useEffect(() => { if (q.data && deck.length < 4 && hasNextPage && !isFetchingNextPage) fetchNextPage(); }, [q.data, deck.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // The card leaves at once; if saving fails it comes back.
  const act = useCallback((p: ProfileCard, action: Action) => {
    setLast(action); setDone((d) => new Set(d).add(p.id));
    api("/swipes", { body: { profileId: p.id, action } }).then((r) => { keepQuota(qc, r.quota); if (r.matched) { showMatch(r); qc.invalidateQueries({ queryKey: ["chats"] }); } if (action === "like" || r.matched) qc.invalidateQueries({ queryKey: ["likes"] }); })
      .catch((e: ApiFailure) => { toast(e.message); if (e.code === "swipe_limit") qc.invalidateQueries({ queryKey: ["quota"] }); if (e.status !== 404) setDone((d) => { const n = new Set(d); n.delete(p.id); return n; }); });
  }, [qc, toast]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (!top || locked || document.querySelector("dialog[open], [aria-modal=true]") || (e.target as HTMLElement).closest("input, textarea, select")) return; if (e.key === "ArrowRight") act(top, "like"); if (e.key === "ArrowLeft") act(top, "pass"); };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [top, act, locked]);
  // A new batch starts with a fresh deck, so anyone who joined meanwhile comes first.
  const wasLocked = useRef(false);
  useEffect(() => { if (wasLocked.current && !locked) { setDone(new Set()); qc.resetQueries({ queryKey: ["discover"] }); } wasLocked.current = locked; }, [locked, qc]);

  const prefs = mine.data?.preferences ?? DEFAULT_PREFERENCES, extras = extrasOn(prefs);
  const restart = () => { setDone(new Set()); qc.resetQueries({ queryKey: ["discover"] }); };
  const clear = () => api("/preferences", { method: "PATCH", body: { ...prefs, ...NO_EXTRAS } }).then(async () => { await qc.invalidateQueries({ queryKey: ["profile"] }); restart(); }).catch((e: ApiFailure) => toast(e.message));
  if (me.data && !approved) return me.data.moderation === "rejected"
    ? <Empty title="Your profile needs a change" action={<Link href="/app/profile" className="btn btn-black">Edit my profile</Link>}>{me.data.moderationNote}</Empty>
    : <Empty title="Your profile is being checked" action={<Link href="/app/profile" className="btn btn-black">See my profile</Link>}>A person looks at every new profile before it goes live. We'll notify you here when it's approved.</Empty>;
  if (q.error) return <Failed error={q.error} retry={() => q.refetch()} />;
  const filterButton = <button onClick={() => setFilters(true)} className="btn btn-line btn-sm"><SlidersHorizontal className="size-4" />Filters{extras > 0 && <span className="grid size-6 place-items-center rounded-full bg-pink text-sm text-ink"><span aria-hidden>{extras}</span><span className="sr-only">, {extras} on</span></span>}</button>;
  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 md:px-8 md:py-8">
      <div className="mb-4 flex items-center justify-between"><div><h1 className="text-3xl font-extrabold md:text-4xl">Discover</h1>{quota.data && !locked && <p className="mt-1 text-sm font-medium text-mute" aria-live="polite"><Link href="/app/plans" className="underline decoration-pink decoration-2 underline-offset-4">{quota.data.left} of {quota.data.limit} left{quota.data.left <= 5 ? `, then wait ${waitText(quota.data.hours * 3_600_000)}` : ""}</Link></p>}</div>{filterButton}</div>
      {locked ? <Wait quota={quota.data!} onReady={() => quota.refetch()} /> : q.isPending || (!top && (hasNextPage || isFetchingNextPage)) ? <div className="skeleton mx-auto h-[min(66dvh,640px)] max-w-md lg:mx-0" />
        : !top ? <Empty title={extras ? "No one else fits your filters" : "That's everyone for now"} action={<div className="flex flex-wrap justify-center gap-3"><Button onClick={() => setFilters(true)}>Change filters</Button>{extras > 0 ? <Button tone="line" onClick={clear}>Clear {extras === 1 ? "1 filter" : `${extras} filters`}</Button> : <Button tone="line" onClick={restart}>Look again</Button>}</div>}>{extras ? "Clear a few to see more people, or check back later." : "Try a wider age range or more places."} New people join every week.</Empty>
        : <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr] lg:gap-14">
          <div className="mx-auto w-full max-w-md">
            <div className="relative h-[min(calc(100dvh-21.5rem),640px)] min-h-96 [perspective:1200px]">{deck[2] && <div aria-hidden className="pass absolute inset-0 translate-y-8 scale-[.86] opacity-60" />}{deck[1] && <div aria-hidden className="pass absolute inset-0 translate-y-4 scale-[.93]"><PassPhoto p={{ ...deck[1], photos: deck[1].photos.slice(0, 1) }} /></div>}
              <AnimatePresence custom={last}><SwipeCard key={top.id} p={top} exit={last} onSwipe={(a) => act(top, a)} /></AnimatePresence></div>
            <div className="mt-6 flex items-center justify-center gap-5">
              <button onClick={() => act(top, "pass")} aria-label={`Pass on ${top.displayName}`} className="grid size-18 place-items-center rounded-full bg-paper shadow-[var(--shadow-soft)] transition hover:bg-ink hover:text-paper active:scale-90"><X className="size-8" /></button>
              <button onClick={() => act(top, "like")} aria-label={`Like ${top.displayName}`} className="group grid size-22 place-items-center rounded-full btn-pink transition active:scale-90"><Mark className="w-11 transition-transform group-hover:scale-115" /></button>
            </div><p className="mt-3 hidden text-center text-sm text-mute lg:block">Left arrow to pass, right arrow to like</p>
          </div>
          <AnimatePresence mode="wait"><motion.div key={top.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .15 }} className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-lg"><div className="panel"><PersonDetails p={top} />
            <div className="mt-8 flex gap-6 border-t-2 border-line pt-5"><SafetyActions person={top} onGone={() => setDone((d) => new Set(d).add(top.id))} /></div></div></motion.div></AnimatePresence>
        </div>}
      <Modal open={filters} onClose={() => setFilters(false)} title="Filters"><PreferencesForm full pinned initial={mine.data?.preferences ?? null} action="Show people" onSaved={() => { setFilters(false); restart(); }} /></Modal>
    </div>
  );
}
