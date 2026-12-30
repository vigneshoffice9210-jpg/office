import * as Haptics from "expo-haptics";
import { Mic, MicOff, Phone, PhoneOff, SwitchCamera, Video, VideoOff, Volume2, VolumeX } from "lucide-react-native";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Vibration, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { C } from "@/lib/theme";
import { audio, rtc, VideoView } from "@/lib/webrtc";
import { Portal } from "./portal";
import { useSocket } from "./realtime";
import { Avatar, IconBtn, T, toast } from "./ui";

type Kind = "audio" | "video";
interface Peer { name: string; photo: string | null }
interface View_ { phase: "outgoing" | "incoming" | "connecting" | "active"; kind: Kind; peer: Peer }
const Ctx = createContext<{ start: (conversationId: string, kind: Kind, peer: Peer) => void; busy: boolean }>({ start: () => {}, busy: false });
export const useCall = () => useContext(Ctx);

const ENDED: Record<string, string> = { no_answer: "No answer", offline: "They're not online right now. We've left them a missed call.", declined: "Call declined", cancelled: "", hung_up: "Call ended", disconnected: "The connection dropped", closed: "Call ended" };
const NO_CALLS = "Calls don't work in the Expo Go test app. They work in the installed app.";

async function openMedia(kind: Kind): Promise<any> {
  if (!rtc) throw new Error(NO_CALLS);
  try { return await rtc.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } as any, video: kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } as any : false }); }
  catch (e: any) {
    if (kind === "video" && ["NotFoundError", "NotReadableError", "OverconstrainedError"].includes(e?.name)) return openMedia("audio");
    throw new Error(["NotAllowedError", "SecurityError"].includes(e?.name) ? "Allow the microphone and camera for OfficeCrush in your phone's settings, then call again." : "The microphone couldn't start. Close other apps that use it, then try again.");
  }
}
function Ring({ delay }: { delay: number }) {
  const t = useSharedValue(0); useEffect(() => { t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1)); }, [t, delay]);
  const a = useAnimatedStyle(() => ({ opacity: .7 * (1 - t.value), transform: [{ scale: 1 + .7 * t.value }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 99, borderWidth: 4, borderColor: C.pink }, a]} />;
}
interface Live { callId: string | null; pc: any; stream: any; queue: any[]; session: number; chain: Promise<void>; early: any[] }
const blank = (session: number): Live => ({ callId: null, pc: null, stream: null, queue: [], session, chain: Promise.resolve(), early: [] });

/** The same call steps as the website (frontend/src/components/calls.tsx), so the two can call each other. */
export function CallProvider({ children }: { children: React.ReactNode }) {
  const socket = useSocket(), inset = useSafeAreaInsets();
  const [view, setView] = useState<View_ | null>(null), [mic, setMic] = useState(true), [cam, setCam] = useState(true), [loud, setLoud] = useState(false), [seconds, setSeconds] = useState(0), [weak, setWeak] = useState(false), [remoteVideo, setRemoteVideo] = useState(false);
  const [local, setLocal] = useState<any>(null), [remote, setRemote] = useState<{ stream: any; n: number } | null>(null);
  // `session` guards against async work (permission prompts, ICE config) finishing after the call has gone.
  const r = useRef<Live>(blank(0));
  const drop = (c: Live) => { c.pc?.close(); c.stream?.getTracks().forEach((t: any) => t.stop()); c.stream?.release?.(); };
  const reset = useCallback(() => { const c = r.current; r.current = blank(c.session + 1); setView(null); setLocal(null); setRemote(null); setMic(true); setCam(true); setLoud(false); setSeconds(0); setWeak(false); setRemoteVideo(false); drop(c); }, []);
  const hangUp = useCallback(() => { if (r.current.callId) socket?.emit("call:end", { callId: r.current.callId }); reset(); }, [socket, reset]);
  const keepStream = useCallback((s: any) => { r.current.stream = s; setLocal(s); setCam(s.getVideoTracks().length > 0); }, []);

  const connect = useCallback(async (caller: boolean) => {
    const session = r.current.session, callId = r.current.callId, config = await api("/calls/ice");
    if (session !== r.current.session) return;
    const pc: any = new rtc!.RTCPeerConnection(config); r.current.pc = pc;
    const send = (signal: unknown) => socket?.emit("call:signal", { callId, signal });
    r.current.stream?.getTracks().forEach((t: any) => pc.addTrack(t, r.current.stream));
    pc.addEventListener("icecandidate", (e: any) => { if (e.candidate) send({ candidate: e.candidate.toJSON() }); });
    pc.addEventListener("track", (e: any) => {
      if (session !== r.current.session) return;
      setRemote((x) => ({ stream: e.streams[0], n: (x?.n ?? 0) + 1 }));
      if (e.track.kind === "video") { setRemoteVideo(!e.track.muted); e.track.addEventListener("mute", () => setRemoteVideo(false)); e.track.addEventListener("unmute", () => setRemoteVideo(true)); }
    });
    pc.addEventListener("connectionstatechange", () => {
      if (session !== r.current.session) return;
      if (pc.connectionState === "connected") { setWeak(false); setView((v) => v && { ...v, phase: "active" }); }
      if (pc.connectionState === "disconnected") setWeak(true);
      if (pc.connectionState === "failed") { toast("The call couldn't connect. One of your networks may be blocking calls."); hangUp(); }
    });
    if (caller) { const offer = await pc.createOffer(); await pc.setLocalDescription(offer); send({ sdp: { type: offer.type, sdp: offer.sdp } }); }
    for (const s of r.current.early.splice(0)) handle(s);
  }, [socket, hangUp]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!rtc) return toast(NO_CALLS);
    if (!socket?.connected) return toast("You're offline. Reconnect to place a call.");
    if (view) return;
    const session = r.current.session; setView({ phase: "outgoing", kind, peer });
    try {
      const stream = await openMedia(kind);
      if (session !== r.current.session) return stream.getTracks().forEach((t: any) => t.stop());
      keepStream(stream);
      const res = await socket.timeout(10_000).emitWithAck("call:start", { conversationId, kind });
      if (session !== r.current.session) { if (res.callId) socket.emit("call:end", { callId: res.callId }); return; }
      if (res.error) throw new Error(res.error);
      r.current.callId = res.callId;
    } catch (e: any) { if (session === r.current.session) { reset(); toast(e?.message?.includes("timed out") ? "The call didn't go through. Try again." : e.message); } }
  }, [socket, view, reset, keepStream]);

  const accept = useCallback(async () => {
    const session = r.current.session, callId = r.current.callId;
    if (!socket || !view || !callId) return;
    setView({ ...view, phase: "connecting" });
    try {
      const stream = await openMedia(view.kind);
      if (session !== r.current.session) return stream.getTracks().forEach((t: any) => t.stop());
      keepStream(stream);
      const res = await socket.timeout(10_000).emitWithAck("call:accept", { callId });
      if (session !== r.current.session) return;
      if (res.error) throw new Error(res.error);
      await connect(false);
    } catch (e: any) { if (session === r.current.session) { hangUp(); toast(e.message); } }
  }, [socket, view, connect, hangUp, keepStream]);

  useEffect(() => {
    if (!socket) return;
    const all: Record<string, (x: any) => void> = {
      "call:incoming": (c) => { if (r.current.callId || !rtc) return; r.current.callId = c.callId; setView({ phase: "incoming", kind: c.kind, peer: { name: c.name, photo: c.photo } }); },
      "call:accepted": ({ callId }) => { if (callId === r.current.callId) { setView((v) => v && { ...v, phase: "connecting" }); connect(true).catch(() => hangUp()); } },
      "call:ended": ({ callId, reason }) => { if (callId !== r.current.callId) return; reset(); if (ENDED[reason]) toast(ENDED[reason]); },
      "call:handled": ({ callId }) => { if (callId === r.current.callId) reset(); },
      "call:signal": ({ callId, signal }) => { if (callId === r.current.callId) handle(signal); },
      disconnect: () => { if (r.current.callId) { reset(); toast("The connection dropped"); } },
    };
    for (const [k, f] of Object.entries(all)) socket.on(k, f);
    return () => { for (const [k, f] of Object.entries(all)) socket.off(k, f); };
  }, [socket, connect, reset, hangUp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => drop(r.current), []);

  const phase = view?.phase, kind = view?.kind;
  useEffect(() => { if (phase !== "incoming") return; audio?.startRingtone("_DEFAULT_", [0, 800, 1200], "", 40); if (!audio) Vibration.vibrate([0, 800, 1200], true); return () => { audio?.stopRingtone(); Vibration.cancel(); }; }, [phase]);
  // Voice calls start at the ear, video calls on the loudspeaker.
  const talking = !!phase && phase !== "incoming";
  useEffect(() => { if (!talking) return; audio?.start({ media: kind, ringback: phase === "outgoing" ? "_DTMF_" : "" }); setLoud(kind === "video"); return () => audio?.stop(); }, [talking, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === "connecting") audio?.stopRingback(); if (phase !== "active") return; const i = setInterval(() => setSeconds((x) => x + 1), 1000); return () => clearInterval(i); }, [phase]);

  const toggle = (k: Kind) => { const on = k === "audio" ? !mic : !cam; void Haptics.selectionAsync(); r.current.stream?.getTracks().filter((t: any) => t.kind === k).forEach((t: any) => { t.enabled = on; }); if (k === "audio") setMic(on); else { setCam(on); socket?.emit("call:signal", { callId: r.current.callId, signal: { cam: on } }); } };
  const speaker = () => { audio?.setForceSpeakerphoneOn(!loud); setLoud(!loud); };
  const flip = () => r.current.stream?.getVideoTracks()[0]?._switchCamera();
  const status = !view ? "" : weak ? "Reconnecting" : { outgoing: "Ringing", incoming: view.kind === "video" ? "Incoming video call" : "Incoming voice call", connecting: "Connecting", active: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` }[view.phase];
  const showRemote = !!remote && remoteVideo, hasCam = !!local?.getVideoTracks().length;
  const Round = ({ on, label, onPress, children, bg }: { on?: boolean; label: string; onPress: () => void; children: React.ReactNode; bg?: string }) => <IconBtn size={62} label={label} state={{ selected: on }} onPress={onPress} style={{ backgroundColor: bg ?? (on ? C.paper : "#3a3037") }}>{children}</IconBtn>;
  const tint = (on: boolean) => (on ? C.ink : C.paper);

  return <Ctx.Provider value={{ start, busy: !!view }}>{children}
    {view && <Portal level={4} onBack={() => {}}><Animated.View entering={FadeIn.duration(240)} testID={`call-${view.phase}`} style={{ flex: 1, backgroundColor: C.ink }}>
      {/* On iPhone and Android sound plays without a view. In a browser preview this element also plays it. */}
      {remote && <VideoView key={Platform.OS === "web" ? "r" : remote.n} stream={remote.stream} style={[StyleSheet.absoluteFill as object, { width: "100%", height: "100%", opacity: showRemote ? 1 : 0 }]} />}
      <View style={{ flex: 1, alignItems: "center", justifyContent: showRemote ? "flex-start" : "center", gap: 24, padding: 24, paddingTop: inset.top + 24 }}>
        {!showRemote && <View>{view.phase !== "active" && <><Ring delay={0} /><Ring delay={900} /></>}<Avatar photo={view.peer.photo} name={view.peer.name} size={176} /></View>}
        <View style={[{ alignItems: "center" }, showRemote && { backgroundColor: "rgba(0,0,0,.8)", borderRadius: 99, paddingHorizontal: 24, paddingVertical: 8 }]}><T w="d700" size={showRemote ? 18 : 36} color={C.paper} style={!showRemote && { marginTop: 24 }}>{view.peer.name}</T><T color="rgba(255,255,255,.85)" accessibilityLiveRegion="polite" style={{ fontVariant: ["tabular-nums"] }}>{status}</T></View></View>
      {hasCam && cam && <View style={{ position: "absolute", right: 16, top: inset.top + 16, width: 112, aspectRatio: .75, borderRadius: 16, overflow: "hidden", backgroundColor: C.pink, borderWidth: 3, borderColor: C.ink }}><VideoView stream={local} mirror front style={{ width: "100%", height: "100%" }} /></View>}
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 16, paddingBottom: Math.max(40, inset.bottom + 16) }}>{view.phase === "incoming" ? <>
        <Round label="Decline call" bg={C.paper} onPress={hangUp}><PhoneOff color={C.ink} /></Round><Round label="Answer call" bg={C.pink} onPress={accept}>{view.kind === "video" ? <Video color={C.ink} /> : <Phone color={C.ink} />}</Round></> : <>
        <Round on={!mic} label={mic ? "Mute microphone" : "Unmute microphone"} onPress={() => toggle("audio")}>{mic ? <Mic color={C.paper} /> : <MicOff color={C.ink} />}</Round>
        {hasCam && <Round on={!cam} label={cam ? "Turn camera off" : "Turn camera on"} onPress={() => toggle("video")}>{cam ? <Video color={C.paper} /> : <VideoOff color={C.ink} />}</Round>}
        {hasCam && Platform.OS !== "web" && <Round label="Switch camera" onPress={flip}><SwitchCamera color={C.paper} /></Round>}
        {!hasCam && audio && <Round on={loud} label={loud ? "Use the earpiece" : "Use the loudspeaker"} onPress={speaker}>{loud ? <Volume2 color={tint(true)} /> : <VolumeX color={tint(false)} />}</Round>}
        <Round label="End call" bg={C.pink} onPress={hangUp}><PhoneOff color={C.ink} /></Round></>}</View>
    </Animated.View></Portal>}</Ctx.Provider>;
}
