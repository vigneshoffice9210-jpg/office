export interface Quota { limit: number; hours: number; left: number; resetsAt: string | null }
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "11 hours 59 minutes". Rounds up, so it never promises too early. */
export function waitText(ms: number) {
  const total = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(total / 60), m = total % 60;
  return [h && plural(h, "hour"), m && plural(m, "minute")].filter(Boolean).join(" ");
}
