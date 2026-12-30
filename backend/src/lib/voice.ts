import { ApiError } from "./errors";
import { VOICE_MAX_SECONDS, VOICE_RATE } from "../shared/voice";

const BARS = 40, HEADER = 44;
/**
 * Voice notes arrive as plain 16 kHz mono WAV, which every browser can play. Only the samples are kept: the header is
 * rebuilt here, so nothing else in the upload is ever stored or served.
 */
export function prepareVoice(input: Buffer): { data: Buffer; seconds: number; peaks: number[] } {
  const bad = new ApiError(400, "bad_voice", "That recording couldn't be read. Record it again.");
  if (input.length <= HEADER || input.toString("latin1", 0, 4) !== "RIFF" || input.toString("latin1", 8, 16) !== "WAVEfmt " || input.readUInt16LE(20) !== 1 || input.readUInt16LE(22) !== 1
    || input.readUInt32LE(24) !== VOICE_RATE || input.readUInt16LE(34) !== 16 || input.toString("latin1", 36, 40) !== "data") throw bad;
  const pcm = input.subarray(HEADER, HEADER + ((input.length - HEADER) & ~1)), count = pcm.length / 2, seconds = count / VOICE_RATE;
  if (seconds < 0.4) throw new ApiError(400, "short_voice", "That was too short. Record for a little longer.");
  if (seconds > VOICE_MAX_SECONDS + 2) throw new ApiError(400, "long_voice", "Voice messages can be up to 2 minutes.");
  const loud = Array.from({ length: BARS }, (_, b) => { let sum = 0; const from = Math.floor((b * count) / BARS), to = Math.floor(((b + 1) * count) / BARS); for (let i = from; i < to; i++) sum += pcm.readInt16LE(i * 2) ** 2; return Math.sqrt(sum / Math.max(1, to - from)); });
  const top = Math.max(...loud, 300), head = Buffer.alloc(HEADER);
  head.write("RIFF", 0, "latin1"); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8, "latin1"); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(VOICE_RATE, 24); head.writeUInt32LE(VOICE_RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36, "latin1"); head.writeUInt32LE(pcm.length, 40);
  return { data: Buffer.concat([head, pcm]), seconds: Math.round(seconds * 10) / 10, peaks: loud.map((v) => Math.round((v / top) * 100)) };
}
/** Sends a stored chat file. Safari only plays audio from servers that answer range requests. */
export function mediaResponse(data: Buffer, range: string | null, cache: string): Response {
  const audio = data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WAVE";
  const headers: Record<string, string> = { "Content-Type": audio ? "audio/wav" : "image/webp", "Cache-Control": cache, "Content-Security-Policy": "default-src 'none'" };
  if (!audio) return new Response(new Uint8Array(data), { headers });
  headers["Accept-Ranges"] = "bytes";
  const m = /^bytes=(\d*)-(\d*)$/.exec(range ?? "");
  if (!m || (!m[1] && !m[2])) return new Response(new Uint8Array(data), { headers });
  const start = m[1] ? Number(m[1]) : Math.max(0, data.length - Number(m[2])), end = m[1] && m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
  if (start > end || start >= data.length) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.length}` } });
  return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${data.length}` } });
}
