/**
 * What API routes receive: a standard Request plus its address and cookies, already read.
 *
 * The mobile app has no browser to guard its login, so it keeps the login in the phone's secure storage and sends it in
 * its own headers: X-OC-Client: app, and X-OC-Cookie in place of Cookie. Another website can't imitate this, because
 * browsers ask permission before sending custom headers and this server never grants it. Real cookies are ignored on
 * such requests, and staff logins aren't accepted.
 */
export class ApiRequest extends Request {
  readonly address: URL;
  readonly cookies = new Map<string, string>();
  readonly fromApp: boolean;
  constructor(url: URL, init: RequestInit & { duplex?: "half" }) {
    super(url, init);
    this.address = url;
    this.fromApp = this.headers.get("x-oc-client") === "app";
    for (const part of (this.headers.get(this.fromApp ? "x-oc-cookie" : "cookie") ?? "").split(";")) {
      const i = part.indexOf("=");
      if (i < 0) continue;
      try { this.cookies.set(part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim())); } catch { /* not one of ours */ }
    }
    if (this.fromApp) this.cookies.delete("oc_admin");
  }
}
export interface CookieOptions { path: string; maxAge: number; httpOnly?: boolean; secure?: boolean; sameSite?: "lax" | "strict" }
export function setCookie(res: Response, name: string, value: string, o: CookieOptions) {
  res.headers.append("Set-Cookie", [
    `${name}=${encodeURIComponent(value)}`, `Path=${o.path}`, `Max-Age=${o.maxAge}`,
    o.httpOnly && "HttpOnly", o.secure && "Secure", o.sameSite && `SameSite=${o.sameSite}`,
  ].filter(Boolean).join("; "));
}
