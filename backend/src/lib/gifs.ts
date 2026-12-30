import { ApiError } from "./errors";

/** GIPHY search, switched on by GIPHY_API_KEY. The browser only ever sends an id; the server decides which file to fetch. */
const KEY = () => process.env.GIPHY_API_KEY || "";
export const gifSearchOn = () => !!KEY();
const unavailable = () => new ApiError(502, "gif_unavailable", "GIF search isn't answering. Try again, or send one from your device.");
async function call(path: string, q: Record<string, string>) {
  const res = await fetch(`https://api.giphy.com/v1/gifs/${path}?${new URLSearchParams({ api_key: KEY(), ...q })}`, { signal: AbortSignal.timeout(6000) }).catch(() => null);
  if (!res?.ok) throw unavailable();
  return (await res.json()).data;
}
export async function searchGifs(q: string): Promise<{ id: string; title: string; preview: string }[]> {
  const rows = await call(q ? "search" : "trending", { ...(q ? { q } : {}), limit: "24", rating: "pg-13" });
  return rows.map((g: any) => ({ id: String(g.id), title: String(g.title || "GIF"), preview: String(g.images?.fixed_width?.webp || g.images?.fixed_width?.url || "") })).filter((g: any) => g.preview.startsWith("https://"));
}
export async function fetchGif(id: string): Promise<Buffer> {
  if (!KEY()) throw new ApiError(400, "gif_off", "GIF search is off.");
  const g = await call(encodeURIComponent(id), {}), raw = g?.images?.fixed_width?.webp || g?.images?.fixed_width?.url;
  let url: URL; try { url = new URL(raw); } catch { throw unavailable(); }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".giphy.com")) throw unavailable();
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: "error" }).catch(() => null);
  if (!res?.ok || Number(res.headers.get("content-length") ?? 0) > 8 * 1024 * 1024) throw unavailable();
  return Buffer.from(await res.arrayBuffer());
}
