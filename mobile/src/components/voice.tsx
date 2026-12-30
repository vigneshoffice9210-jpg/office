import { createAudioPlayer, requestRecordingPermissionsAsync, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { LinearGradient } from "expo-linear-gradient";
import { Pause, Play, Trash2 } from "lucide-react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import type { ChatMessage } from "@shared/types";
import { VOICE_MAX_SECONDS, VOICE_RATE } from "@shared/voice";
import { source, type Upload } from "@/lib/api";
import { useAudioStream } from "@/lib/mic";
import { C } from "@/lib/theme";
import { Mark } from "./mark";
import { IconBtn, T } from "./ui";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Wraps the microphone's samples in the plain 16 kHz WAV file the server and every device understand. */
export function toWav(parts: Int16Array[], rate: number): Uint8Array {
  const all = new Int16Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
  // Some phones only record at their own speed, so the sound is converted when needed.
  const step = rate / VOICE_RATE, n = Math.min(Math.floor(all.length / step), VOICE_MAX_SECONDS * VOICE_RATE), out = new Uint8Array(44 + n * 2), v = new DataView(out.buffer), word = (o: number, s: string) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  word(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); word(8, "WAVE"); word(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, VOICE_RATE, true); v.setUint32(28, VOICE_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { let x = all[i]; if (step !== 1) { let sum = 0, c = 0; for (let j = Math.floor(i * step); j < Math.max(Math.floor(i * step) + 1, Math.floor((i + 1) * step)) && j < all.length; j++) { sum += all[j]; c++; } x = Math.round(sum / Math.max(1, c)); } v.setInt16(44 + i * 2, x, true); }
  return out;
}

/** Takes the place of the message box while recording. The microphone is released when this closes. */
export function Recorder({ onClose, onSend, onError }: { onClose: () => void; onSend: (f: Upload) => void; onError: (text: string) => void }) {
  const [state, setState] = useState<"starting" | "recording" | "full" | "sending">("starting"), [secs, setSecs] = useState(0), [levels, setLevels] = useState<number[]>([]);
  const got = useRef({ parts: [] as Int16Array[], n: 0, rate: VOICE_RATE, full: false }), cb = useRef({ onClose, onError }); cb.current = { onClose, onError };
  const { stream } = useAudioStream({ sampleRate: VOICE_RATE, channels: 1, encoding: "int16", onBuffer: (b) => {
    const g = got.current; if (g.full) return;
    const s = new Int16Array(b.data.slice(0)); g.parts.push(s); g.n += s.length; g.rate = b.sampleRate; const t = g.n / g.rate; setSecs(Math.min(t, VOICE_MAX_SECONDS));
    let sum = 0; for (let i = 0; i < s.length; i += 4) sum += (s[i] / 32768) ** 2; const level = Math.min(1, Math.sqrt(sum / Math.max(1, s.length / 4)) * 5); setLevels((l) => [...l.slice(-59), level]);
    if (t >= VOICE_MAX_SECONDS) { g.full = true; stream.stop(); setState("full"); }
  } });
  // A layout effect ends first, so the microphone is off before the stream itself is thrown away.
  useLayoutEffect(() => {
    let gone = false; const fail = (t: string) => { if (!gone) { cb.current.onError(t); cb.current.onClose(); } };
    (async () => {
      try {
        if (!(await requestRecordingPermissionsAsync()).granted) return fail("Microphone access is off. Allow it for OfficeCrush in your phone's settings");
        if (gone) return; await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }); if (gone) return;
        await stream.start(); if (gone) stream.stop(); else setState("recording");
      } catch { fail("The microphone couldn't start. Try again"); }
    })();
    const app = AppState.addEventListener("change", (s) => { if (s === "background") cb.current.onClose(); });
    return () => { gone = true; app.remove(); try { stream.stop(); } catch { /* already released */ } void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {}); };
  }, [stream]);
  const finish = () => { if (secs < .5) return onError("Hold on a moment longer, then send"); setState("sending"); if (!got.current.full) stream.stop(); onSend({ uri: "", name: "voice.wav", type: "audio/wav", bytes: toWav(got.current.parts, got.current.rate) }); onClose(); };
  return <View accessibilityLabel="Recording a voice message" style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 28, padding: 6, overflow: "hidden" }}><LinearGradient colors={[C.pinkTop, C.pink]} style={StyleSheet.absoluteFill} />
    <IconBtn size={44} label="Delete recording" onPress={onClose} style={{ backgroundColor: C.paper }}><Trash2 size={20} color={C.ink} /></IconBtn>
    <View style={{ flex: 1, height: 36, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 3, overflow: "hidden" }}>{state === "starting" ? <T w={500} size={15} numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>Starting</T> : levels.map((l, i) => <View key={i} style={{ width: 3, borderRadius: 2, backgroundColor: C.ink, height: `${10 + l * 90}%` }} />)}</View>
    <T w={600} accessibilityLabel={state === "full" ? "Recording stopped at the 2 minute limit" : clock(secs)} style={{ paddingHorizontal: 4, fontVariant: ["tabular-nums"] }}>{clock(secs)}</T>
    <Pressable accessibilityRole="button" accessibilityLabel="Send voice message" disabled={state === "starting" || state === "sending"} onPress={finish} style={({ pressed }) => ({ minHeight: 44, minWidth: 72, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: C.ink, opacity: state === "starting" ? .6 : pressed ? .8 : 1 })}>{state === "sending" ? <Mark loading w={28} /> : <T w={700} color={C.paper}>Send</T>}</Pressable></View>;
}

let playing: AudioPlayer | null = null;
export function VoicePlayer({ m, name, style, onLongPress }: { m: ChatMessage; name: string; style?: StyleProp<ViewStyle>; onLongPress: () => void }) {
  const v = m.voice!, player = useRef<AudioPlayer | null>(null), [on, setOn] = useState(false), [at, setAt] = useState(0), [rate, setRate] = useState(1), [broken, setBroken] = useState(false), width = useRef(1);
  useEffect(() => () => { if (playing === player.current) playing = null; player.current?.remove(); player.current = null; }, []);
  const load = () => {
    if (player.current) return player.current;
    const p = createAudioPlayer(source(v.src), { updateInterval: 80 }); player.current = p;
    p.addListener("playbackStatusUpdate", (s) => { if (player.current !== p) return; setOn(s.playing); setAt(s.didJustFinish ? 0 : s.currentTime); if (s.didJustFinish) { p.pause(); void p.seekTo(0); } if (s.error) { setBroken(true); setOn(false); p.remove(); player.current = null; } });
    return p;
  };
  const toggle = () => { setBroken(false); const p = load(); if (p.playing) return p.pause(); if (playing && playing !== p) playing.pause(); playing = p; void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).then(() => { p.setPlaybackRate(rate); p.play(); }, () => setBroken(true)); };
  const speed = () => { const r = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1; setRate(r); player.current?.setPlaybackRate(r); }, seek = (t: number) => { const to = Math.max(0, Math.min(v.seconds, t)); setAt(to); void load().seekTo(to); };
  const who = m.mine ? "you" : name;
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, width: 252, borderRadius: 22, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, overflow: "hidden", backgroundColor: C.theirs }, style]}>{m.mine && <LinearGradient colors={[C.pinkTop, C.pink]} style={StyleSheet.absoluteFill} />}
    <IconBtn size={40} label={`${on ? "Pause" : "Play"} voice message from ${who}`} onPress={toggle} style={{ backgroundColor: C.ink }}>{on ? <Pause size={18} color={C.paper} fill={C.paper} /> : <Play size={18} color={C.paper} fill={C.paper} style={{ marginLeft: 2 }} />}</IconBtn>
    {broken ? <T size={14} style={{ flex: 1 }}>Couldn't play. Tap to retry</T> : <Pressable accessibilityRole="adjustable" accessibilityLabel="Position" accessibilityValue={{ text: `${clock(at)} of ${clock(v.seconds)}` }} accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => seek(at + (e.nativeEvent.actionName === "increment" ? 2 : -2))} onLayout={(e) => { width.current = e.nativeEvent.layout.width; }} onLongPress={onLongPress} onPress={(e) => seek((e.nativeEvent.locationX / width.current) * v.seconds)} style={{ flex: 1, height: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>{v.peaks.map((p, i) => <View key={i} pointerEvents="none" style={{ width: 2, borderRadius: 1, backgroundColor: C.ink, opacity: i / v.peaks.length < at / v.seconds ? 1 : .35, height: `${Math.max(12, p)}%` }} />)}</Pressable>}
    {on || rate > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={`Speed ${rate} times. Change`} hitSlop={8} onPress={speed} style={{ width: 40, minHeight: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,.7)" }}><T w={700} size={12}>{rate}x</T></Pressable> : <T size={12} center style={{ width: 40, fontVariant: ["tabular-nums"] }}>{clock(at || v.seconds)}</T>}</View>;
}
