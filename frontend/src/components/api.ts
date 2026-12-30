export class ApiFailure extends Error {
  constructor(public code: string, message: string, public status: number, public field?: string) { super(message); }
}
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
      headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  } catch { throw new ApiFailure("offline", "You seem to be offline. Check your connection and try again.", 0); }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiFailure(json?.error?.code ?? "error", json?.error?.message ?? "Something went wrong. Try again.", res.status, json?.error?.field);
  return json?.data as T;
}
export const photoUrl = (id: string | null | undefined) => (id ? `/api/v1/photos/${id}` : null);
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export function whenOf(iso: string) {
  const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return days <= 0 ? timeOf(iso) : days === 1 ? "Yesterday" : days < 7 ? d.toLocaleDateString([], { weekday: "long" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
}
