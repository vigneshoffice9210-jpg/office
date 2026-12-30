"use client";
import { motion } from "motion/react";
import { Copy, MoreHorizontal, Plus, Reply, SmilePlus, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ChatMessage } from "@shared/types";
import { timeOf } from "./api";
import { EmojiPicker } from "./chat-composer";
import { Avatar } from "./ui";
import { VoicePlayer } from "./voice";

const QUICK = ["❤️", "😂", "😮", "😢", "😡", "👍"];
const ONLY_EMOJI = /^(?=.*\p{Extended_Pictographic})[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\s]{1,14}$/u;
const LONG_PRESS = 450, DOUBLE_TAP = 280;

export function Bubble({ m, first, last, name, photo, onReact, onReply, onMenu, onOpen }: { m: ChatMessage; first: boolean; last: boolean; name: string; photo: string | null; onReact: (e: string | null) => void; onReply: () => void; onMenu: (box: DOMRect) => void; onOpen: () => void }) {
  const box = useRef<HTMLDivElement>(null), hold = useRef<ReturnType<typeof setTimeout>>(undefined), tap = useRef<ReturnType<typeof setTimeout>>(undefined), held = useRef(false), [burst, setBurst] = useState(0), [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(matchMedia("(pointer: coarse)").matches); return () => { clearTimeout(hold.current); clearTimeout(tap.current); }; }, []);
  const menu = () => onMenu(box.current!.getBoundingClientRect()), big = m.type === "text" && ONLY_EMOJI.test(m.text);
  const like = () => { const on = m.reactions.some((r) => r.mine && r.emoji === "❤️"); if (!on) setBurst((b) => b + 1); onReact(on ? null : "❤️"); };
  // One tap opens a photo, two taps like it, a long press opens the menu.
  const tapped = () => { if (held.current) return void (held.current = false); if (tap.current) { clearTimeout(tap.current); tap.current = undefined; return like(); } tap.current = setTimeout(() => { tap.current = undefined; if (m.type === "photo") onOpen(); }, DOUBLE_TAP); };
  const side = m.mine ? `${first ? "" : "rounded-tr-lg"} ${last ? "" : "rounded-br-lg"}` : `${first ? "" : "rounded-tl-lg"} ${last ? "" : "rounded-bl-lg"}`;
  const tool = "grid size-9 place-items-center rounded-full text-mute hover:bg-pink-soft hover:text-ink";
  const who = m.mine ? "You" : name;
  return <div className={`group flex items-end gap-2 ${m.mine ? "flex-row-reverse" : ""} ${m.reactions.length ? "mb-4" : ""}`}>
    {!m.mine && (last ? <Avatar photo={photo} name={name} className="size-8" /> : <span className="w-8 shrink-0" />)}
    <motion.div drag={touch && m.type !== "voice" ? "x" : false} dragDirectionLock dragSnapToOrigin dragConstraints={{ left: 0, right: 0 }} dragElastic={m.mine ? { left: .35, right: 0 } : { left: 0, right: .35 }} onDragStart={() => clearTimeout(hold.current)} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70) onReply(); }}
      initial={{ opacity: 0, scale: .94, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: .18 }} style={{ originX: m.mine ? 1 : 0 }} className={`flex min-w-0 max-w-[76%] flex-col ${m.mine ? "items-end" : "items-start"}`}>
      {m.reply && <div className={`mb-1 max-w-full ${m.mine ? "text-right" : ""}`}><p className="px-2 text-xs text-mute">{m.mine ? "You" : name} replied to {m.reply.mine ? (m.mine ? "yourself" : "you") : m.mine ? name : "their own message"}</p><p className="mt-1 inline-block max-w-full truncate rounded-2xl bg-pink-soft px-3.5 py-1.5 text-sm text-mute">{m.reply.text}</p></div>}
      <div ref={box} data-message={m.id} title={timeOf(m.sentAt)} onClick={tapped} onContextMenu={(e) => { if (touch) e.preventDefault(); }}
        onPointerDown={(e) => { if (e.pointerType === "mouse") return; held.current = false; hold.current = setTimeout(() => { held.current = true; navigator.vibrate?.(10); menu(); }, LONG_PRESS); }} onPointerUp={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)}
        className="relative max-w-full touch-manipulation [-webkit-touch-callout:none]">
        <span className="sr-only">{who}, {timeOf(m.sentAt)}:</span>
        {m.media ? <button type="button" onKeyDown={(e) => { if (e.key === "Enter" && m.type === "photo") { e.preventDefault(); onOpen(); } }} aria-label={m.type === "photo" ? `Open photo from ${m.mine ? "you" : name}` : `GIF from ${m.mine ? "you" : name}`} className={`block overflow-hidden rounded-[24px] bg-pink-soft ${side}`} style={{ width: m.media.w >= m.media.h ? "min(17rem, 62vw)" : "min(14rem, 54vw)", aspectRatio: `${Math.max(.6, Math.min(1.9, m.media.w / m.media.h))}` }}><img src={m.media.src} alt="" draggable={false} className="size-full object-cover" /></button>
          : m.voice ? <VoicePlayer m={m} name={name} className={`${side} ${m.mine ? "bg-gradient-to-b from-[#ff6fae] to-pink" : "bg-[#f1e8ed]"}`} />
          : big ? <p className="px-1 text-5xl leading-tight">{m.text}</p>
          : <p className={`whitespace-pre-wrap break-words rounded-[22px] px-4 py-2 [overflow-wrap:anywhere] ${side} ${m.mine ? "bg-gradient-to-b from-[#ff6fae] to-pink" : "bg-[#f1e8ed]"}`}>{m.text}</p>}
        {burst > 0 && <motion.span key={burst} aria-hidden initial={{ scale: 0, opacity: 1 }} animate={{ scale: [0, 1.5, 1.2], opacity: [1, 1, 0], y: [0, -6, -34] }} transition={{ duration: .8 }} className="pointer-events-none absolute inset-0 grid place-items-center text-6xl">❤️</motion.span>}
        {m.reactions.length > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); const mine = m.reactions.find((r) => r.mine); if (mine) onReact(null); else menu(); }} aria-label={`Reactions: ${m.reactions.map((r) => `${r.emoji} from ${r.mine ? "you" : name}`).join(", ")}`} className={`absolute -bottom-4 z-[1] flex h-7 items-center gap-0.5 rounded-full bg-paper px-2 text-[.95rem] shadow-[0_2px_8px_rgb(90_0_45/.22)] ${m.mine ? "right-2" : "left-2"}`}>{[...new Set(m.reactions.map((r) => r.emoji))].map((e) => <span key={e}>{e}</span>)}{m.reactions.length > 1 && m.reactions[0].emoji === m.reactions[1].emoji && <span className="text-xs font-semibold">2</span>}</button>}
      </div></motion.div>
    <div className={`hidden shrink-0 self-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 sm:flex ${m.mine ? "flex-row-reverse" : ""}`}><button type="button" onClick={menu} aria-label={`React to ${m.mine ? "your" : `${name}'s`} message`} title="React" className={tool}><SmilePlus className="size-5" /></button><button type="button" onClick={onReply} aria-label="Reply" title="Reply" className={tool}><Reply className="size-5" /></button><button type="button" onClick={menu} aria-label="More options" title="More" className={tool}><MoreHorizontal className="size-5" /></button></div>
  </div>;
}

export function MessageMenu({ m, box, onClose, onReact, onReply, onUnsend, onCopy }: { m: ChatMessage; box: DOMRect; onClose: () => void; onReact: (e: string | null) => void; onReply: () => void; onUnsend: () => void; onCopy: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [all, setAll] = useState(false), [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 }), mine = m.reactions.find((r) => r.mine)?.emoji;
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  // Sits by the message and always stays on screen.
  useLayoutEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); const w = d.offsetWidth, h = d.offsetHeight, fit = (v: number, max: number) => Math.max(8, Math.min(v, max - 8)); setPos({ left: fit(m.mine ? box.right - w : box.left, innerWidth - w), top: fit(box.top - 64, innerHeight - h) }); }, [all, box, m.mine]);
  const act = (fn: () => void) => () => { fn(); onClose(); }, row = "flex min-h-12 w-full items-center justify-between gap-6 px-5 text-left font-medium hover:bg-pink-soft";
  return <dialog ref={ref} aria-label="Message options" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} style={pos} className="m-0 max-w-none overflow-visible bg-transparent p-0 text-ink backdrop:!bg-ink/25"><motion.div initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: .15 }} className="grid w-[min(20rem,calc(100vw-1rem))] gap-2">
    {all ? <div className="h-[min(24rem,70dvh)] overflow-hidden rounded-[28px] bg-paper pt-3 shadow-2xl"><EmojiPicker onPick={(e) => { onReact(e); onClose(); }} /></div> : <>
      <div className="flex justify-between rounded-full bg-paper p-1.5 shadow-2xl">{QUICK.map((e, i) => <motion.button type="button" key={e} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", duration: .4, bounce: .5, delay: i * .025 }} aria-label={`React ${e}`} aria-pressed={mine === e} onClick={act(() => onReact(mine === e ? null : e))} className="grid size-10 place-items-center rounded-full text-2xl hover:bg-pink-soft aria-pressed:bg-pink-mid">{e}</motion.button>)}<button type="button" onClick={() => setAll(true)} aria-label="More emoji" className="grid size-10 place-items-center rounded-full bg-pink-soft"><Plus className="size-5" /></button></div>
      <div className="overflow-hidden rounded-3xl bg-paper py-1 shadow-2xl"><p className="px-5 pb-1 pt-2 text-sm text-mute">{timeOf(m.sentAt)}</p><button type="button" className={row} onClick={act(onReply)}>Reply<Reply className="size-5" /></button>{m.type === "text" && <button type="button" className={row} onClick={act(onCopy)}>Copy<Copy className="size-5" /></button>}{m.mine && <button type="button" className={`${row} text-pink-deep`} onClick={act(onUnsend)}>Unsend<Trash2 className="size-5" /></button>}</div></>}
  </motion.div></dialog>;
}

export function PhotoViewer({ src, onClose }: { src: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} aria-label="Photo" onClose={onClose} onClick={onClose} className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0"><motion.img initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: .2 }} src={src} alt="Photo from your chat" className="size-full object-contain p-2 sm:p-10" /><button type="button" onClick={onClose} aria-label="Close photo" className="absolute right-4 top-4 grid size-12 place-items-center rounded-full bg-ink/70 text-paper hover:bg-ink"><X /></button></dialog>;
}
