import Constants from "expo-constants";
import { File as DiskFile } from "expo-file-system";
import { Platform } from "react-native";
import { authHeaders, keep } from "./session";

/** Your live address, or while developing, port 3100 on the computer that runs the app's own server. */
const computer = Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
export const BASE = (process.env.EXPO_PUBLIC_API_URL || (Platform.OS === "web" ? location.origin : `http://${computer}:3100`)).replace(/\/$/, "");

export class ApiFailure extends Error {
  constructor(public code: string, message: string, public status: number, public field?: string) { super(message); }
}
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/v1${path}`, {
      method: opts.method ?? (opts.body !== undefined || opts.form ? "POST" : "GET"),
      headers: { ...authHeaders(), "User-Agent": `OfficeCrush app (${Platform.OS === "ios" ? "iPhone" : "Android"})`, ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  } catch { throw new ApiFailure("offline", "We can't reach OfficeCrush. Check your connection and try again.", 0); }
  await keep(res.headers.get("x-oc-set-cookie"));
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ApiFailure(json?.error?.code ?? "error", json?.error?.message ?? "Something went wrong. Try again.", res.status, json?.error?.field);
  return json.data as T;
}

/** A picture or sound to show. Our own files need the login; it's never sent to any other address. */
export const source = (path: string) => (path.startsWith("/") ? { uri: BASE + path, headers: authHeaders() } : { uri: path });
export const photoPath = (id: string | null | undefined) => (id ? `/api/v1/photos/${id}` : null);

export interface Upload { uri: string; name: string; type: string; bytes?: Uint8Array }
/** Adds a file from the phone, or bytes made in the app, to a form. */
export async function attach(form: FormData, field: string, u: Upload) {
  if (Platform.OS === "web") form.set(field, new File([u.bytes ? new Uint8Array(u.bytes) : await (await fetch(u.uri)).blob()], u.name, { type: u.type }));
  else form.set(field, { name: u.name, type: u.type, bytes: async () => u.bytes ?? new DiskFile(u.uri).bytes() } as unknown as Blob);
}

export const timeOf = (iso: string | number) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export function whenOf(iso: string) {
  const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return days <= 0 ? timeOf(iso) : days === 1 ? "Yesterday" : days < 7 ? d.toLocaleDateString([], { weekday: "long" }) : d.toLocaleDateString([], { day: "numeric", month: "short" });
}
