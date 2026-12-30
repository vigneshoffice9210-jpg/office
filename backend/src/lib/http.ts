import { type ApiRequest } from "./web";
import { ZodError, type ZodType } from "zod";
import { ApiError, notFound } from "./errors";
import { env } from "./env";
import { isId } from "./crypto";
import { getAdmin, getUser, type AdminSession, type UserSession } from "./session";
import { hit } from "./ratelimit";

export { ApiError, notFound };

type Ctx = { params: Promise<Record<string, string>> };
interface Base { req: ApiRequest; ip: string; params: Record<string, string>; body: <T>(schema: ZodType<T>) => Promise<T> }
type Limit = { name: string; max: number; seconds: number };

/** server.ts sets x-oc-ip from the socket on every request, overwriting whatever the client sent. */
export const clientIp = (h: Headers) => h.get("x-oc-ip") || "unknown";
export const limit = (key: string, max: number, seconds: number) => {
  if (!hit(key, max, seconds)) throw new ApiError(429, "rate_limited", "Too many attempts. Wait a few minutes and try again.");
};

function sameOrigin(req: ApiRequest) {
  const origin = req.headers.get("origin");
  return !!origin && origin === new URL(env.appUrl).origin;
}

async function run(req: ApiRequest, ctx: Ctx, fn: (b: Base) => Promise<unknown>): Promise<Response> {
  try {
    if (!["GET", "HEAD"].includes(req.method) && !req.fromApp && !sameOrigin(req)) throw new ApiError(403, "bad_origin", "This request came from another site.");
    const params = (await ctx.params) ?? {};
    for (const v of Object.values(params)) if (!isId(v)) throw notFound();
    const out = await fn({
      req, params, ip: clientIp(req.headers),
      body: async (schema) => {
        let raw: unknown;
        try { raw = await req.json(); } catch { throw new ApiError(400, "bad_json", "The request could not be read."); }
        return schema.parse(raw);
      },
    });
    if (out instanceof Response) return out;
    return Response.json({ data: out ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: { code: e.code, message: e.message } }, { status: e.status });
    if (e instanceof ZodError) {
      const i = e.issues[0];
      return Response.json({ error: { code: "invalid", message: i?.message ?? "Check the form and try again.", field: i?.path.join(".") } }, { status: 400 });
    }
    const id = Math.random().toString(36).slice(2, 10);
    // Only code and stack: mysql errors carry the full SQL (with values) in .sql, which must not reach logs.
    console.error(`[api ${id}] ${req.method} ${req.address.pathname}`, (e as any)?.code ?? "", (e as Error)?.stack?.split("\n").slice(e && (e as any).sql ? 1 : 0, 6).join("\n"));
    return Response.json({ error: { code: "server_error", message: `Something broke on our side. Try again, and quote ${id} if it keeps happening.` } }, { status: 500 });
  }
}

export const publicRoute = (fn: (b: Base) => Promise<unknown>, lim?: Limit) => (req: ApiRequest, ctx: Ctx) =>
  run(req, ctx, async (b) => { if (lim) limit(`${lim.name}:ip:${b.ip}`, lim.max, lim.seconds); return fn(b); });

export const userRoute = (fn: (b: Base & { user: UserSession }) => Promise<unknown>, lim?: Limit) => (req: ApiRequest, ctx: Ctx) =>
  run(req, ctx, async (b) => {
    const user = await getUser(req.cookies.get("oc_session"));
    if (!user) throw new ApiError(401, "signed_out", "Log in to continue.");
    if (lim) limit(`${lim.name}:user:${user.id}`, lim.max, lim.seconds);
    return fn({ ...b, user });
  });

const RANK = { moderator: 1, admin: 2, super_admin: 3 } as const;
export type Role = keyof typeof RANK;
export const hasRole = (role: Role, min: Role) => RANK[role] >= RANK[min];

export const adminRoute = (min: Role, fn: (b: Base & { admin: AdminSession }) => Promise<unknown>) => (req: ApiRequest, ctx: Ctx) =>
  run(req, ctx, async (b) => {
    const admin = await getAdmin(req.cookies.get("oc_admin"));
    if (!admin || !admin.mfaPassed) throw new ApiError(401, "signed_out", "Log in to the admin console.");
    if (!hasRole(admin.role, min)) throw new ApiError(403, "forbidden", "Your role does not include this action.");
    return fn({ ...b, admin });
  });
