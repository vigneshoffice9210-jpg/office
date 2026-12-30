/** Fixed-window counters in memory. Correct for one server process; use Redis before running several. */
const g = globalThis as unknown as { __ocHits?: Map<string, { n: number; until: number }> };
const hits = (g.__ocHits ??= new Map());

export function hit(key: string, max: number, seconds: number): boolean {
  const now = Date.now();
  if (hits.size > 50_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const cur = hits.get(key);
  if (!cur || cur.until < now) { hits.set(key, { n: 1, until: now + seconds * 1000 }); return true; }
  return ++cur.n <= max;
}
