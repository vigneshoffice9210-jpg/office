"use client";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Heart, ImagePlus, Mic, Search, Smile, SwitchCamera, Upload, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage } from "@shared/types";
import { STICKERS } from "@shared/stickers";
import { api } from "./api";
import { Mark } from "./mark";
import { useToast } from "./providers";
import { Recorder } from "./voice";

type Group = { name: string; emojis: { emoji: string; name: string; words?: string }[] };
const TABS: Record<string, string> = { "Smileys & Emotion": "😀", "People & Body": "👋", "Animals & Nature": "🐶", "Food & Drink": "🍔", "Travel & Places": "✈️", Activities: "⚽", Objects: "💡", Symbols: "💗" };
const RECENT = "oc:emoji";
const recents = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) ?? "[]"); } catch { return []; } };
const remember = (e: string) => { try { localStorage.setItem(RECENT, JSON.stringify([e, ...recents().filter((x) => x !== e)].slice(0, 24))); } catch { /* private mode */ } };

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [q, setQ] = useState(""), find = useDeferredValue(q.trim().toLowerCase()), [recent] = useState(recents), box = useRef<HTMLDivElement>(null);
  const { data } = useQuery<Group[]>({ queryKey: ["emoji"], staleTime: Infinity, gcTime: Infinity, queryFn: async () => { const [groups, words] = (await Promise.all([import("unicode-emoji-json/data-by-group.json"), import("emojilib/dist/emoji-en-US.json")])).map((x) => x.default as any); return (groups as any[]).filter((g) => TABS[g.name]).map((g) => ({ name: g.name, emojis: g.emojis.filter((e: any) => Number(e.emoji_version) <= 15).map((e: any) => ({ emoji: e.emoji, name: e.name, words: `${e.name} ${(words[e.emoji] ?? []).join(" ")}`.replaceAll("_", " ").toLowerCase() })) })); } });
  const shown = useMemo<Group[]>(() => { if (!data) return []; if (!find) return recent.length ? [{ name: "Recent", emojis: recent.map((emoji) => ({ emoji, name: "recent" })) }, ...data] : data; const hit = data.flatMap((g) => g.emojis).filter((e) => ` ${e.words}`.includes(` ${find}`)); return [{ name: hit.length ? "Results" : "No emoji found", emojis: hit }]; }, [data, find, recent]);
  return <div className="flex h-full min-h-0 flex-col">
    <SearchBox label="Search emoji" value={q} onChange={setQ} />
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-2">{!data ? <div className="grid h-full place-items-center"><Mark loading className="w-14" /></div> : shown.map((g) => <section key={g.name} data-group={g.name} className="[contain-intrinsic-size:auto_400px] [content-visibility:auto]"><h3 className="px-1 pb-1 pt-3 font-sans text-sm font-semibold tracking-normal text-mute">{g.name}</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))]">{g.emojis.map((e) => <button type="button" key={e.emoji} aria-label={e.name === "recent" ? e.emoji : e.name} title={e.name === "recent" ? undefined : e.name} onClick={() => { remember(e.emoji); onPick(e.emoji); }} className="grid aspect-square place-items-center rounded-xl text-[1.65rem] leading-none transition hover:bg-pink-soft active:scale-125">{e.emoji}</button>)}</div></section>)}</div>
    {!find && <nav aria-label="Emoji groups" className="flex justify-between border-t border-line px-2 py-1">{Object.entries(TABS).map(([n, e]) => <button type="button" key={n} aria-label={n} title={n} onClick={() => box.current?.querySelector(`[data-group="${n}"]`)?.scrollIntoView({ block: "start" })} className="grid size-10 place-items-center rounded-full text-xl hover:bg-pink-soft">{e}</button>)}</nav>}
  </div>;
}
const SearchBox = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <label className="mx-3 mb-1 flex items-center gap-2 rounded-full bg-pink-soft px-4"><Search className="size-4 shrink-0" aria-hidden /><span className="sr-only">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} className="min-h-11 w-full min-w-0 bg-transparent outline-none placeholder:text-mute" /></label>;

function GifPicker({ onSticker, onGiphy, onUpload }: { onSticker: (id: string) => void; onGiphy: (id: string, preview: string) => void; onUpload: () => void }) {
  const [q, setQ] = useState(""), find = useDeferredValue(q.trim().toLowerCase()), [term, setTerm] = useState("");
  useEffect(() => { const t = setTimeout(() => setTerm(find), 350); return () => clearTimeout(t); }, [find]);
  const web = useQuery<{ search: boolean; items: { id: string; title: string; preview: string }[] }>({ queryKey: ["gifs", term], queryFn: () => api(`/gifs?q=${encodeURIComponent(term)}`), staleTime: 300_000, retry: false });
  const mine = STICKERS.filter(([, name, words]) => !find || `${name} ${words}`.toLowerCase().includes(find)), items = web.data?.items ?? [];
  const cell = "block w-full overflow-hidden rounded-2xl bg-pink-soft transition hover:brightness-105 active:scale-95";
  return <div className="flex h-full min-h-0 flex-col"><SearchBox label="Search GIFs" value={q} onChange={setQ} />
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-2"><div className="grid grid-cols-3 gap-2">
      {!find && <button type="button" onClick={onUpload} className={`${cell} grid aspect-square place-content-center justify-items-center gap-1.5 text-sm font-semibold`}><Upload className="size-6" />From device</button>}
      {mine.map(([id, name]) => <button type="button" key={id} aria-label={`Send GIF: ${name}`} onClick={() => onSticker(id)} className={cell}><img src={`/stickers/${id}.webp`} alt="" loading="lazy" className="aspect-square w-full object-cover" /></button>)}
      {items.map((g) => <button type="button" key={g.id} aria-label={`Send GIF: ${g.title}`} onClick={() => onGiphy(g.id, g.preview)} className={cell}><img src={g.preview} alt="" loading="lazy" className="aspect-square w-full object-cover" /></button>)}</div>
      {find && !mine.length && !items.length && !web.isFetching && <p className="py-10 text-center text-mute">No GIFs match that. Try “coffee” or “haha”.</p>}{web.error && <p className="py-4 text-center text-sm text-mute">{web.error.message}</p>}</div>
    {web.data?.search && <p className="border-t border-line py-1.5 text-center text-xs text-mute">Powered by GIPHY</p>}</div>;
}

/** Live camera: preview, capture, then send or retake. The camera is switched off as soon as this closes. */
function CameraBox({ onClose, onSend }: { onClose: () => void; onSend: (f: File) => void }) {
  const dialog = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null), file = useRef<File | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user"), [many, setMany] = useState(false), [ready, setReady] = useState(false), [error, setError] = useState(""), [shot, setShot] = useState<string | null>(null);
  useEffect(() => { const d = dialog.current!; if (!d.open) d.showModal(); }, []);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);
  useEffect(() => {
    if (shot) return;
    let stream: MediaStream | null = null, gone = false; setReady(false); setError("");
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setError("This browser can't open the camera here. Choose a photo instead.");
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (gone) return s.getTracks().forEach((t) => t.stop());
        stream = s; video.current!.srcObject = s; setMany((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput").length > 1);
      } catch (e: any) { if (!gone) setError(e?.name === "NotAllowedError" ? "Camera access is off. Allow it in your browser's site settings, then try again." : e?.name === "NotFoundError" ? "No camera found on this device." : "The camera is busy or couldn't start. Close other apps that use it, then try again."); }
    })();
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing, shot]);
  const snap = () => { const v = video.current!, c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d")!.drawImage(v, 0, 0); c.toBlob((b) => { if (!b) return; file.current = new File([b], "photo.jpg", { type: "image/jpeg" }); setShot(URL.createObjectURL(b)); }, "image/jpeg", .9); };
  const round = "grid size-12 place-items-center rounded-full bg-white/15 text-paper hover:bg-white/25";
  return <dialog ref={dialog} onClose={onClose} aria-label="Take a photo" className="m-auto h-dvh max-h-none w-screen max-w-none bg-ink p-0 text-paper sm:h-[min(46rem,94dvh)] sm:w-[min(34rem,94vw)] sm:rounded-[36px]"><div className="relative flex h-full flex-col">
    <div className="relative min-h-0 flex-1 overflow-hidden">{shot ? <img src={shot} alt="The photo you just took" className="size-full object-contain" /> : error ? <div role="alert" className="grid h-full place-content-center justify-items-center gap-5 p-8 text-center"><Camera className="size-12 text-pink" /><p className="max-w-xs">{error}</p></div>
      : <><video ref={video} autoPlay playsInline muted onPlaying={() => setReady(true)} className={`size-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />{!ready && <div className="absolute inset-0 grid place-items-center"><Mark loading className="w-16" /></div>}</>}
      <button type="button" onClick={onClose} aria-label="Close camera" className={`${round} absolute left-4 top-4 !bg-ink/50`}><X /></button></div>
    <div className="flex min-h-32 items-center justify-center gap-10 p-5">{shot ? <><button type="button" className="btn btn-white" onClick={() => setShot(null)}>Retake</button><button type="button" autoFocus className="btn btn-pink" onClick={() => { onSend(file.current!); onClose(); }}>Send photo</button></>
      : !error && <><span className="size-12" /><button type="button" onClick={snap} disabled={!ready} aria-label="Take photo" className="grid size-20 place-items-center rounded-full ring-4 ring-paper transition active:scale-90 disabled:opacity-40"><span className="size-16 rounded-full bg-gradient-to-b from-[#ff6fae] to-pink" /></button>{many ? <button type="button" onClick={() => setFacing(facing === "user" ? "environment" : "user")} aria-label="Switch camera" className={round}><SwitchCamera /></button> : <span className="size-12" />}</>}</div></div></dialog>;
}

/** Shrinks big photos before upload. GIF and WebP are left alone because they may be animated. */
async function lighter(f: File): Promise<File> {
  if (/gif|webp/.test(f.type) || (f.size < 2_000_000 && /jpeg|png/.test(f.type))) return f;
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", .88)); return out ? new File([out], "photo.jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

const MAX_AT_ONCE = 6;
export interface ComposerProps { name: string; reply: ChatMessage | null; onCancelReply: () => void; onText: (t: string) => void; onFile: (f: File) => void; onVoice: (f: File) => void; onSticker: (id: string) => void; onGiphy: (id: string, preview: string) => void; onTyping: (on: boolean) => void }
export function Composer({ name, reply, onCancelReply, onText, onFile, onVoice, onSticker, onGiphy, onTyping }: ComposerProps) {
  const toast = useToast(), [text, setText] = useState(""), [panel, setPanel] = useState<null | "emoji" | "gif">(null), [camera, setCamera] = useState(false), [recording, setRecording] = useState(false), [draft, setDraft] = useState<{ file: File; url: string }[]>([]);
  const area = useRef<HTMLTextAreaElement>(null), picker = useRef<HTMLInputElement>(null), root = useRef<HTMLDivElement>(null), typedAt = useRef(0), caret = useRef<number | null>(null);
  useEffect(() => { if (reply) area.current?.focus(); }, [reply]);
  useEffect(() => { if (!panel) return; const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setPanel(null); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setPanel(null); area.current?.focus(); } }; addEventListener("pointerdown", away); addEventListener("keydown", esc); return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", esc); }; }, [panel]);
  useEffect(() => { if (caret.current !== null) { area.current?.setSelectionRange(caret.current, caret.current); caret.current = null; } }, [text]);
  const type = (v: string) => { setText(v); if (v && Date.now() - typedAt.current > 2000) { typedAt.current = Date.now(); onTyping(true); } };
  const insert = (e: string) => { const a = area.current!, s = a.selectionStart ?? text.length, end = a.selectionEnd ?? s; if (text.length + e.length > 2000) return; caret.current = s + e.length; type(text.slice(0, s) + e + text.slice(end)); };
  const add = async (list: Iterable<File>) => {
    const all = [...list].filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)); if (!all.length) return toast("Choose a photo or GIF");
    const room = MAX_AT_ONCE - draft.length; if (all.length > room) toast(`You can send ${MAX_AT_ONCE} at a time`);
    const ready = (await Promise.all(all.slice(0, Math.max(0, room)).map(lighter))).filter((f) => { if (f.size <= 8 * 1024 * 1024) return true; toast("Photos and GIFs can be up to 8 MB"); return false; });
    setDraft((d) => [...d, ...ready.map((file) => ({ file, url: URL.createObjectURL(file) }))]); area.current?.focus();
  };
  const drop = (url: string) => { URL.revokeObjectURL(url); setDraft((d) => d.filter((x) => x.url !== url)); };
  const send = () => { const t = text.trim(); if (!t && !draft.length) return; draft.forEach((d) => { onFile(d.file); URL.revokeObjectURL(d.url); }); setDraft([]); if (t) onText(t); setText(""); setPanel(null); typedAt.current = 0; onTyping(false); };
  const full = !!text.trim() || draft.length > 0, tool = "grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-pink-soft active:scale-90 aria-expanded:bg-pink-mid";
  return <div ref={root} className="relative mx-auto w-full max-w-3xl px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-5" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) void add(e.dataTransfer.files); }}>
    <AnimatePresence>{panel && <motion.div role="dialog" aria-label={panel === "emoji" ? "Emoji" : "GIFs"} initial={{ opacity: 0, y: 16, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .97 }} transition={{ duration: .18 }} className="absolute inset-x-3 bottom-full z-20 h-[min(25rem,56dvh)] origin-bottom-right overflow-hidden rounded-[28px] bg-paper pt-3 shadow-[0_24px_60px_-12px_rgb(90_0_45/.45)] ring-1 ring-line sm:left-auto sm:right-6 sm:w-[25rem]">
      {panel === "emoji" ? <EmojiPicker onPick={insert} /> : <GifPicker onUpload={() => { picker.current!.accept = "image/gif"; picker.current!.click(); }} onSticker={(id) => { onSticker(id); setPanel(null); }} onGiphy={(id, p) => { onGiphy(id, p); setPanel(null); }} />}</motion.div>}</AnimatePresence>
    {reply && <div className="mb-2 flex items-center gap-3 rounded-2xl bg-pink-soft py-2 pl-4 pr-2"><p className="min-w-0 flex-1 text-sm"><span className="block font-semibold">Replying to {reply.mine ? "yourself" : name}</span><span className="block truncate text-mute">{reply.type === "photo" ? "Photo" : reply.type === "gif" ? "GIF" : reply.type === "voice" ? "Voice message" : reply.text}</span></p><button type="button" onClick={onCancelReply} aria-label="Cancel reply" className={tool}><X className="size-5" /></button></div>}
    {draft.length > 0 && <ul aria-label="Photos to send" className="mb-2 flex gap-2 overflow-x-auto p-1">{draft.map((d, i) => <li key={d.url} className="relative shrink-0"><img src={d.url} alt={`Photo ${i + 1} to send`} className="size-20 rounded-2xl object-cover" /><button type="button" onClick={() => drop(d.url)} aria-label={`Remove photo ${i + 1}`} className="absolute -right-1 -top-1 grid size-7 place-items-center rounded-full bg-ink text-paper ring-2 ring-paper"><X className="size-4" /></button></li>)}</ul>}
    {recording ? <Recorder onClose={() => setRecording(false)} onSend={onVoice} onError={toast} /> : <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-1 rounded-[28px] border-2 border-line bg-paper p-1 transition-colors focus-within:border-ink"><label htmlFor="msg" className="sr-only">Message {name}</label>
      <button type="button" onClick={() => { setPanel(null); setCamera(true); }} aria-label="Open camera" className="btn-pink grid size-11 shrink-0 place-items-center rounded-full transition active:scale-90"><Camera className="size-5" /></button>
      <textarea ref={area} id="msg" rows={1} maxLength={2000} value={text} onChange={(e) => type(e.target.value)} onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files); } }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} placeholder="Message" className="max-h-36 min-h-11 w-full min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 outline-none [field-sizing:content] placeholder:text-mute" />
      <span className="flex min-h-11 items-center">
        {!full && <button type="button" onClick={() => { setPanel(null); setRecording(true); }} aria-label="Record a voice message" title="Record a voice message" className={tool}><Mic className="size-[1.4rem]" /></button>}
        {!text && <><button type="button" onClick={() => { picker.current!.accept = "image/*"; picker.current!.click(); }} aria-label="Send photos" title="Send photos" className={tool}><ImagePlus className="size-[1.4rem]" /></button>
          <button type="button" onClick={() => setPanel(panel === "gif" ? null : "gif")} aria-label="Send a GIF" title="Send a GIF" aria-expanded={panel === "gif"} className={tool}><span aria-hidden className="rounded-md border-2 border-current px-1 text-[.68rem] font-bold leading-[1.15rem]">GIF</span></button></>}
        <button type="button" onClick={() => setPanel(panel === "emoji" ? null : "emoji")} aria-label="Add emoji" title="Add emoji" aria-expanded={panel === "emoji"} className={tool}><Smile className="size-[1.4rem]" /></button>
        {full ? <button aria-label="Send message" className="min-h-11 rounded-full px-3.5 font-bold text-pink-deep transition hover:bg-pink-soft active:scale-95">Send</button>
          : <button type="button" onClick={() => onText("❤️")} aria-label="Send a heart" title="Send a heart" className={`${tool} max-[419px]:hidden`}><Heart className="size-[1.4rem]" /></button>}</span></form>}
    <input ref={picker} type="file" multiple hidden aria-label="Choose photos" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; setPanel(null); if (f.length) void add(f); }} />
    {camera && <CameraBox onClose={() => setCamera(false)} onSend={onFile} />}
  </div>;
}
