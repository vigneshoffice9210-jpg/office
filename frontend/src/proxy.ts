import { NextResponse, type NextRequest } from "next/server";

/**
 * Sets a per-request CSP nonce and sends signed-out visitors to the right login page. The cookie check is only
 * for navigation: every API route verifies the session, role and ownership itself.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const needsUser = (pathname.startsWith("/app") || pathname.startsWith("/onboarding")) && !req.cookies.has("oc_session");
  const needsAdmin = pathname.startsWith("/admin") && pathname !== "/admin/login" && !req.cookies.has("oc_admin");
  if (needsUser || needsAdmin) return NextResponse.redirect(new URL(needsAdmin ? "/admin/login" : "/login", req.url));

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'", `img-src 'self' blob: data:${process.env.GIPHY_API_KEY ? " https://*.giphy.com" : ""}`, "media-src 'self' blob:", "font-src 'self' data:",
    `connect-src 'self' ws://${req.headers.get("host")} wss://${req.headers.get("host")}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}
export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$|.*\\.png$|.*\\.webp$).*)" }] };
