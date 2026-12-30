"use client";
import { AnimatePresence, motion } from "motion/react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useToast } from "./providers";
import { useSocket } from "./realtime";
import { Avatar } from "./ui";

type Kind = "audio" | "video";
interface Peer { name: string; photo: string | null }
interface View { phase: "outgoing" | "incoming" | "connecting" | "active"; kind: Kind; peer: Peer }
const Ctx = createContext<{ start: (conversationId: string, kind: Kind, peer: Peer) => void; busy: boolean }>({ start: () => {}, busy: false });
export const useCall = () => useContext(Ctx);

const ENDED: Record<string, string> = { no_answer: "No answer", offline: "They're not online right now. We've left them a missed call.", declined: "Call declined", cancelled: "", hung_up: "Call ended", disconnected: "The connection dropped", closed: "Call ended" };

async function openMedia(kind: Kind): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Calls need a secure (https) address. Open the site over https and try again.");
  const audio = { echoCancellation: true, noiseSuppression: true };
  try { return await navigator.mediaDevices.getUserMedia({ audio, video: kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false }); }
  catch (e: any) {
    if (kind === "video" && ["NotFoundError", "NotReadableError", "OverconstrainedError"].includes(e?.name)) return openMedia("audio");
    throw new Error(e?.name === "NotAllowedError" ? "Allow the microphone and camera in your browser's site settings, then call again." : "No microphone was found. Connect one and try again.");
  }
}
/** Two soft tones, repeated while a call rings. Browsers may keep it silent until the page has been clicked. */
function ringer(high: boolean) {
  let ctx: AudioContext | null = null;
  try { ctx = new AudioContext(); } catch { return () => {}; }
  const beep = () => { if (!ctx || ctx.state !== "running") return; [0, 0.22].forEach((d, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + d; o.frequency.value = (high ? [660, 880] : [440, 440])[i]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.4); }); };
  beep();
  const i = setInterval(beep, 2000);
  return () => { clearInterval(i); void ctx?.close(); };
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const socket = useSocket();
  const toast = useToast();
  const [view, setView] = useState<View | null>(null);
  const [mic, setMic] = useState(true), [cam, setCam] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [weak, setWeak] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  // `session` guards against async work (permission prompts, ICE config) finishing after the call has gone.
  const r = useRef<{ callId: string | null; pc: RTCPeerConnection | null; stream: MediaStream | null; queue: RTCIceCandidateInit[]; session: number; chain: Promise<void>; early: any[] }>({ callId: null, pc: null, stream: null, queue: [], session: 0, chain: Promise.resolve(), early: [] });

  const reset = useCallback(() => {
    const c = r.current;
    c.pc?.close(); c.stream?.getTracks().forEach((t) => t.stop());
    r.current = { callId: null, pc: null, stream: null, queue: [], session: c.session + 1, chain: Promise.resolve(), early: [] };
    setView(null); setLocal(null); setRemote(null); setMic(true); setCam(true); setSeconds(0); setWeak(false); setRemoteVideo(false);
  }, []);
  const hangUp = useCallback(() => { if (r.current.callId) socket?.emit("call:end", { callId: r.current.callId }); reset(); }, [socket, reset]);

  const keepStream = useCallback((s: MediaStream) => { r.current.stream = s; setLocal(s); setCam(s.getVideoTracks().length > 0); }, []);

  const connect = useCallback(async (caller: boolean) => {
    const session = r.current.session, callId = r.current.callId;
    const pc = new RTCPeerConnection(await api<RTCConfiguration>("/calls/ice"));
    if (session !== r.current.session) return pc.close();
    r.current.pc = pc;
    const send = (signal: unknown) => socket?.emit("call:signal", { callId, signal });
    const incoming = new MediaStream();
    r.current.stream?.getTracks().forEach((t) => pc.addTrack(t, r.current.stream!));
    pc.onicecandidate = (e) => e.candidate && send({ candidate: e.candidate.toJSON() });
    pc.ontrack = (e) => {
      incoming.addTrack(e.track); setRemote(new MediaStream(incoming.getTracks()));
      if (e.track.kind === "video") { setRemoteVideo(!e.track.muted); e.track.onmute = () => setRemoteVideo(false); e.track.onunmute = () => setRemoteVideo(true); }
    };
    pc.onconnectionstatechange = () => {
      if (session !== r.current.session) return;
      if (pc.connectionState === "connected") { setWeak(false); setView((v) => v && { ...v, phase: "active" }); }
      if (pc.connectionState === "disconnected") setWeak(true);
      if (pc.connectionState === "failed") { toast("The call couldn't connect. One of your networks may be blocking calls."); hangUp(); }
    };
    if (caller) { const offer = await pc.createOffer(); await pc.setLocalDescription(offer); send({ sdp: { type: offer.type, sdp: offer.sdp } }); }
    for (const s of r.current.early.splice(0)) handle(s);
  }, [socket, toast, hangUp]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Signals run strictly in order; ICE candidates wait until the remote description is set. */
  function handle(signal: any) {
    const c = r.current, session = c.session;
    if (!c.pc) { c.early.push(signal); return; }
    c.chain = c.chain.then(async () => {
      const pc = c.pc;
      if (!pc || session !== r.current.session) return;
      if (signal.sdp) {
        await pc.setRemoteDescription(signal.sdp);
        for (const q of c.queue.splice(0)) await pc.addIceCandidate(q);
        if (signal.sdp.type === "offer") { const a = await pc.createAnswer(); await pc.setLocalDescription(a); socket?.emit("call:signal", { callId: c.callId, signal: { sdp: { type: a.type, sdp: a.sdp } } }); }
      } else if (signal.candidate) { if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate); else c.queue.push(signal.candidate); }
      else if (signal.cam !== undefined) setRemoteVideo(!!signal.cam);
    }).catch((e) => console.warn("call signal", e?.name));
  }

  const start = useCallback(async (conversationId: string, kind: Kind, peer: Peer) => {
    if (!socket?.connected) return toast("You're offline. Reconnect to place a call.");
    if (view) return;
    const session = r.current.session;
    setView({ phase: "outgoing", kind, peer });
    try {
      const stream = await openMedia(kind);
      if (session !== r.current.session) return stream.getTracks().forEach((t) => t.stop());
      keepStream(stream);
      const res = await socket.timeout(10_000).emitWithAck("call:start", { conversationId, kind });
      if (session !== r.current.session) { if (res.callId) socket.emit("call:end", { callId: res.callId }); return; }
      if (res.error) throw new Error(res.error);
      r.current.callId = res.callId;
    } catch (e: any) { if (session === r.current.session) { reset(); toast(e?.message?.includes("timed out") ? "The call didn't go through. Try again." : e.message); } }
  }, [socket, view, toast, reset, keepStream]);

  const accept = useCallback(async () => {
    const session = r.current.session, callId = r.current.callId;
    if (!socket || !view || !callId) return;
    setView({ ...view, phase: "connecting" });
    try {
      const stream = await openMedia(view.kind);
      if (session !== r.current.session) return stream.getTracks().forEach((t) => t.stop());
      keepStream(stream);
      const res = await socket.timeout(10_000).emitWithAck("call:accept", { callId });
      if (session !== r.current.session) return;
      if (res.error) throw new Error(res.error);
      await connect(false);
    } catch (e: any) { if (session === r.current.session) { hangUp(); toast(e.message); } }
  }, [socket, view, connect, hangUp, toast, keepStream]);

  useEffect(() => {
    if (!socket) return;
    const incoming = (c: { callId: string; kind: Kind } & Peer) => {
      if (r.current.callId) return;
      r.current.callId = c.callId; setView({ phase: "incoming", kind: c.kind, peer: { name: c.name, photo: c.photo } });
    };
    const accepted = ({ callId }: { callId: string }) => { if (callId === r.current.callId) { setView((v) => v && { ...v, phase: "connecting" }); connect(true).catch(() => hangUp()); } };
    const ended = ({ callId, reason }: { callId: string; reason: string }) => { if (callId !== r.current.callId) return; reset(); if (ENDED[reason]) toast(ENDED[reason]); };
    const handled = ({ callId }: { callId: string }) => { if (callId === r.current.callId) reset(); };
    const signal = ({ callId, signal: s }: any) => { if (callId === r.current.callId) handle(s); };
    const lost = () => { if (r.current.callId) { reset(); toast("The connection dropped"); } };
    const all = { "call:incoming": incoming, "call:accepted": accepted, "call:ended": ended, "call:handled": handled, "call:signal": signal, disconnect: lost } as Record<string, (x: any) => void>;
    for (const [k, f] of Object.entries(all)) socket.on(k, f);
    return () => { for (const [k, f] of Object.entries(all)) socket.off(k, f); };
  }, [socket, connect, reset, hangUp, toast]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { r.current.pc?.close(); r.current.stream?.getTracks().forEach((t) => t.stop()); }, []);

  const phase = view?.phase;
  useEffect(() => { if (phase !== "outgoing" && phase !== "incoming") return; return ringer(phase === "incoming"); }, [phase]);
  useEffect(() => { if (phase !== "active") return; const i = setInterval(() => setSeconds((s) => s + 1), 1000); return () => clearInterval(i); }, [phase]);

  const toggle = (kind: Kind) => {
    const on = kind === "audio" ? !mic : !cam;
    r.current.stream?.getTracks().filter((t) => t.kind === kind).forEach((t) => { t.enabled = on; });
    if (kind === "audio") setMic(on); else { setCam(on); socket?.emit("call:signal", { callId: r.current.callId, signal: { cam: on } }); }
  };
  const status = !view ? "" : weak ? "Reconnecting" : { outgoing: "Ringing", incoming: view.kind === "video" ? "Incoming video call" : "Incoming voice call", connecting: "Connecting", active: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` }[view.phase];
  const showRemote = !!remote && remoteVideo;
  const hasCam = !!local?.getVideoTracks().length;
  const round = "grid size-16 place-items-center rounded-full transition active:scale-90";

  return (
    <Ctx.Provider value={{ start, busy: !!view }}>{children}
      <AnimatePresence>{view && (
        <motion.div key="call" role="dialog" aria-modal="true" aria-label={`Call with ${view.peer.name}`} data-phase={view.phase} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .94 }} transition={{ duration: .24 }} className="on-pink fixed inset-0 z-[80] flex flex-col bg-ink text-paper">
          {/* Always mounted: this element also plays the other person's audio on voice calls. */}
          <video data-testid="remote" ref={(el) => { if (el && el.srcObject !== remote) el.srcObject = remote; }} autoPlay playsInline className={`absolute inset-0 size-full object-cover ${showRemote ? "" : "opacity-0"}`} />
          <div className={`relative flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center transition-opacity ${showRemote ? "!justify-start !pt-8" : ""}`}>
            {!showRemote && <div className={`relative rounded-full ${view.phase !== "active" ? "ringing" : ""}`}><Avatar photo={view.peer.photo} name={view.peer.name} className="size-44 text-5xl text-ink" /></div>}
            <div className={showRemote ? "rounded-full bg-ink/80 px-6 py-2" : ""}><p className={`font-display font-bold ${showRemote ? "text-lg" : "mt-6 text-4xl"}`}>{view.peer.name}</p><p aria-live="polite" className="tabular-nums text-white/85">{status}</p></div>
          </div>
          {hasCam && <video ref={(el) => { if (el && el.srcObject !== local) el.srcObject = local; }} autoPlay muted playsInline className={`absolute right-4 top-4 aspect-[3/4] w-28 -scale-x-100 rounded-2xl bg-pink object-cover ring-4 ring-ink sm:right-8 sm:top-8 sm:w-44 ${cam ? "" : "hidden"}`} />}
          <div className="relative flex justify-center gap-5 pb-[max(2.500rem,env(safe-area-inset-bottom))]">
            {view.phase === "incoming" ? <>
              <button autoFocus onClick={hangUp} aria-label="Decline call" className={`${round} bg-paper text-ink`}><PhoneOff /></button>
              <button onClick={accept} aria-label="Answer call" className={`${round} bg-pink text-ink`}>{view.kind === "video" ? <Video /> : <Phone />}</button></>
            : <>
              <button onClick={() => toggle("audio")} aria-pressed={!mic} aria-label={mic ? "Mute microphone" : "Unmute microphone"} className={`${round} ${mic ? "bg-[#3a3037]" : "bg-paper text-ink"}`}>{mic ? <Mic /> : <MicOff />}</button>
              {hasCam && <button onClick={() => toggle("video")} aria-pressed={!cam} aria-label={cam ? "Turn camera off" : "Turn camera on"} className={`${round} ${cam ? "bg-[#3a3037]" : "bg-paper text-ink"}`}>{cam ? <Video /> : <VideoOff />}</button>}
              <button autoFocus onClick={hangUp} aria-label="End call" className={`${round} bg-pink text-ink`}><PhoneOff /></button></>}
          </div>
        </motion.div>)}</AnimatePresence>
    </Ctx.Provider>
  );
}
