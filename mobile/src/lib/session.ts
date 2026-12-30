import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * The login, kept in the phone's keychain (iPhone) or keystore (Android). It works like the website's cookie: the server
 * sends a value to keep, and it goes back with every request. See backend/src/lib/web.ts.
 */
const KEY = "oc_session", web = Platform.OS === "web";
const jar = new Map<string, string>();
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export async function loadSession() {
  // A phone restored from a backup can hold a value it can no longer unlock. That means logging in again.
  const saved = web ? sessionStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY, options).catch(() => null);
  if (saved) jar.set(KEY, saved);
}
export const signedIn = () => jar.has(KEY);
export const sessionToken = () => decodeURIComponent(jar.get(KEY) ?? "");
export const authHeaders = (): Record<string, string> => ({ "X-OC-Client": "app", "X-OC-Cookie": [...jar].map(([k, v]) => `${k}=${v}`).join("; ") });

export async function keep(header: string | null) {
  for (const part of header?.split("; ") ?? []) {
    const i = part.indexOf("="), name = part.slice(0, i), value = part.slice(i + 1);
    if (value) jar.set(name, value); else jar.delete(name);
    if (name !== KEY) continue; // the sign-up ticket lasts minutes, so it stays in memory
    if (web) { if (value) sessionStorage.setItem(KEY, value); else sessionStorage.removeItem(KEY); }
    else if (value) await SecureStore.setItemAsync(KEY, value, options); else await SecureStore.deleteItemAsync(KEY, options);
  }
}
export const forget = () => keep(`${KEY}=`);
