"use client";
import { Pause, Play, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { VOICE_MAX_SECONDS, VOICE_RATE } from "@shared/voice";
import type { ChatMessage } from "@shared/types";
import { Mark } from "./mark";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Browsers record in different formats, so each recording is converted to one that plays everywhere. */
async function toWav(blob: Blob): Promise<File> {
  const ctx = new AudioContext(), sound = await ctx.decodeAudioData(await blob.arrayBuffer()).finally(() => ctx.close());
  const length = Math.min(Math.ceil(sound.duration * VOICE_RATE), VOICE_MAX_SECONDS * VOICE_RATE), off = new OfflineAudioContext(1, length, VOICE_RATE), src = off.createBufferSource();
  src.buffer = sound; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + pcm.length * 2)), word = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); word(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, VOICE_RATE, true); v.setUint32(28, VOICE_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new File([v.buffer], "voice.wav", { type: "audio/wav" });
}

/** Takes the place of the message box while recording. The microphone is released when this closes. */
export function Recorder({ onClose, onSend, onError }: { onClose: () => void; onSend: (f: File) => void; onError: (text: string) => void }) {
  const [state, setState] = useState<"starting" | "recording" | "full" | "sending">("starting"), [secs, setSecs] = useState(0), [levels, setLevels] = useState<number[]>([]);
  const rec = useRef<MediaRecorder | null>(null), parts = useRef<Blob[]>([]), send = useRef<HTMLButtonElement>(null), cb = useRef({ onClose, onError }); cb.current = { onClose, onError };
  useEffect(() => {
    let gone = false, stream: MediaStream | undefined, ctx: AudioContext | undefined, tick: ReturnType<typeof setInterval> | undefined;
    const release = () => { clearInterval(tick); stream?.getTracks().forEach((t) => t.stop()); if (ctx && ctx.state !== "closed") void ctx.close(); };
    const fail = (t: string) => { if (!gone) { cb.current.onError(t); cb.current.onClose(); } };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return fail("This browser can't record voice messages here");
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (gone) return s.getTracks().forEach((t) => t.stop());
        stream = s; ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(s).connect(an);
        const r = new MediaRecorder(s), buf = new Float32Array(an.fftSize), began = performance.now(); rec.current = r; parts.current = [];
        r.ondataavailable = (e) => { if (e.data.size) parts.current.push(e.data); }; r.start(); setState("recording"); send.current?.focus();
        tick = setInterval(() => {
          const t = (performance.now() - began) / 1000; an.getFloatTimeDomainData(buf); const rms = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length);
          setSecs(Math.min(t, VOICE_MAX_SECONDS)); setLevels((l) => [...l.slice(-59), Math.min(1, rms * 5)]);
          if (t >= VOICE_MAX_SECONDS && r.state === "recording") { r.stop(); setState("full"); release(); }
        }, 100);
      } catch (e: any) { fail(e?.name === "NotAllowedError" ? "Microphone access is off. Allow it in your browser's site settings" : e?.name === "NotFoundError" ? "No microphone found on this device" : "The microphone couldn't start. Try again"); }
    })();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") cb.current.onClose(); }; addEventListener("keydown", esc);
    return () => { gone = true; removeEventListener("keydown", esc); if (rec.current?.state === "recording") rec.current.stop(); release(); };
  }, []);
  const finish = async () => {
    const r = rec.current; if (!r) return;
    if (secs < .5) return onError("Hold on a moment longer, then send");
    setState("sending");
    try { if (r.state === "recording") await new Promise<void>((ok) => { r.addEventListener("stop", () => ok(), { once: true }); r.stop(); }); onSend(await toWav(new Blob(parts.current, { type: r.mimeType }))); }
    catch { onError("That recording couldn't be read. Try again"); }
    onClose();
  };
  return <div role="group" aria-label="Recording a voice message" className="flex items-center gap-2 rounded-[28px] bg-gradient-to-b from-[#ff6fae] to-pink p-1.5">
    <button type="button" onClick={onClose} aria-label="Delete recording" title="Delete" className="grid size-11 shrink-0 place-items-center rounded-full bg-paper transition active:scale-90"><Trash2 className="size-5" /></button>
    <div aria-hidden className="flex h-9 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">{state === "starting" ? <span className="w-full text-center font-medium">Starting the microphone</span> : levels.map((l, i) => <span key={i} className="w-[3px] shrink-0 rounded-full bg-ink" style={{ height: `${10 + l * 90}%` }} />)}</div>
    <span role="timer" className="flex items-center gap-2 px-1 font-semibold tabular-nums">{state === "recording" && <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-ink" />}{clock(secs)}{state === "full" && <span className="sr-only">Recording stopped at the 2 minute limit</span>}</span>
    <button ref={send} type="button" disabled={state === "starting" || state === "sending"} onClick={finish} aria-label="Send voice message" className="grid min-h-11 min-w-18 place-items-center rounded-full bg-ink px-4 font-bold text-paper transition active:scale-95 disabled:opacity-60">{state === "sending" ? <Mark loading className="w-7" /> : "Send"}</button>
  </div>;
}

let playing: HTMLAudioElement | null = null;
export function VoicePlayer({ m, name, className }: { m: ChatMessage; name: string; className: string }) {
  const v = m.voice!, audio = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [at, setAt] = useState(0), [rate, setRate] = useState(1), [broken, setBroken] = useState(false);
  useEffect(() => { if (!on) return; let f = 0; const step = () => { setAt(audio.current?.currentTime ?? 0); f = requestAnimationFrame(step); }; f = requestAnimationFrame(step); return () => cancelAnimationFrame(f); }, [on]);
  useEffect(() => { const a = audio.current; return () => { a?.pause(); if (playing === a) playing = null; }; }, []);
  const toggle = useCallback(() => { const a = audio.current!; if (!a.paused) return a.pause(); if (playing && playing !== a) playing.pause(); playing = a; setBroken(false); a.play().catch((e) => { if (e?.name !== "AbortError") setBroken(true); }); }, []);
  const speed = () => { const r = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(r); audio.current!.playbackRate = r; };
  const done = at / v.seconds, who = m.mine ? "you" : name;
  return <div onClick={(e) => { if ((e.target as HTMLElement).closest("button,input")) e.stopPropagation(); }} className={`flex w-[min(17rem,64vw)] items-center gap-2.5 rounded-[22px] py-2 pl-2 pr-3 ${className}`}>
    <audio ref={audio} src={v.src} preload="none" onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setAt(0); audio.current!.currentTime = 0; }} onError={() => { setOn(false); setBroken(true); }} />
    <button type="button" onClick={toggle} aria-label={`${on ? "Pause" : "Play"} voice message from ${who}`} className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-paper transition active:scale-90">{on ? <Pause className="size-[1.1rem] fill-current" /> : <Play className="ml-0.5 size-[1.1rem] fill-current" />}</button>
    {broken ? <span className="flex-1 text-sm">Couldn't play. Tap to retry</span> : <span className="relative flex h-8 min-w-0 flex-1 items-center justify-between rounded has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink"><span aria-hidden className="contents">{v.peaks.map((p, i) => <span key={i} className={`w-[2.5px] rounded-full bg-ink ${i / v.peaks.length < done ? "" : "opacity-35"}`} style={{ height: `${Math.max(12, p)}%` }} />)}</span>
      <input type="range" min={0} max={v.seconds} step={.1} value={at} aria-label="Position" aria-valuetext={`${clock(at)} of ${clock(v.seconds)}`} onChange={(e) => { const t = Number(e.target.value); setAt(t); const a = audio.current!; if (a.readyState) a.currentTime = t; else { a.addEventListener("loadedmetadata", () => { a.currentTime = t; }, { once: true }); a.preload = "metadata"; a.load(); } }} className="absolute inset-0 size-full cursor-pointer opacity-0" /></span>}
    {on || rate > 1 ? <button type="button" onClick={speed} aria-label={`Speed ${rate} times. Change`} className="min-h-8 w-10 shrink-0 rounded-full bg-paper/70 text-xs font-bold">{rate}x</button> : <span className="w-10 text-center text-xs tabular-nums">{clock(at || v.seconds)}</span>}
  </div>;
}
