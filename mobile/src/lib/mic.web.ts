import type { AudioStreamBuffer, AudioStreamOptions } from "expo-audio";
import { useMemo, useRef } from "react";

/** Used only when the app is previewed in a browser, where expo-audio has no sample stream. */
export function useAudioStream(o: AudioStreamOptions) {
  const cb = useRef(o.onBuffer); cb.current = o.onBuffer;
  const stream = useMemo(() => { let end = () => {}; return {
    async start() {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true }), ctx = new AudioContext({ sampleRate: o.sampleRate }), node = ctx.createScriptProcessor(2048, 1, 1);
      node.onaudioprocess = (e) => { const f = e.inputBuffer.getChannelData(0), s = Int16Array.from(f, (x) => Math.max(-1, Math.min(1, x)) * 32767); cb.current?.({ data: s.buffer, sampleRate: ctx.sampleRate, channels: 1, timestamp: ctx.currentTime } as AudioStreamBuffer); };
      ctx.createMediaStreamSource(mic).connect(node).connect(ctx.destination);
      end = () => { mic.getTracks().forEach((t) => t.stop()); void ctx.close(); end = () => {}; };
    },
    stop() { end(); },
  }; }, [o.sampleRate]);
  return { stream, isStreaming: false };
}
