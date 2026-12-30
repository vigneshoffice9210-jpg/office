import { ApiRequest } from "./lib/web";
import { readdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { env } from "./lib/env";

type Handler = (req: ApiRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
interface Route { parts: string[]; handlers: Record<string, Handler | undefined> }
/** Uploads are at most 8 MB plus form fields. Routes set their own lower limits. */
const MAX_BODY = 9 * 1024 * 1024;
const param = (s: string) => /^\[(\w+)\]$/.exec(s)?.[1];

/** Every src/api/<path>/route.ts answers /api/<path>. A folder named [id] matches any value. */
function loadRoutes(): Route[] {
  const root = path.join(__dirname, "api");
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => path.basename(f) === "route.ts");
  const routes = files.map((f): Route => ({ parts: path.dirname(f).split(path.sep), handlers: require(path.join(root, f)) }));
  // Fixed names before [id], so /profiles/me is never read as an id.
  const rank = (r: Route) => r.parts.map((p) => (param(p) ? "1" : "0")).join("");
  return routes.sort((a, b) => rank(a).localeCompare(rank(b)));
}
function match(routes: Route[], pathname: string) {
  let parts: string[];
  try { parts = pathname.split("/").slice(2).map(decodeURIComponent); } catch { return null; }
  for (const r of routes) {
    if (r.parts.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (r.parts.every((p, i) => { const name = param(p); if (name) params[name] = parts[i]; return name ? parts[i] !== "" : p === parts[i]; })) return { handlers: r.handlers, params };
  }
  return null;
}
/** Reads the request only when a handler asks for its body, and stops at MAX_BODY. */
function bodyOf(req: IncomingMessage) {
  let chunks: AsyncIterator<Buffer> | undefined, size = 0;
  return new ReadableStream<Uint8Array>({
    async pull(c) {
      chunks ??= req[Symbol.asyncIterator]();
      const { done, value } = await chunks.next();
      if (done) return c.close();
      size += value.length;
      if (size > MAX_BODY) throw new Error("Body too large");
      c.enqueue(new Uint8Array(value));
    },
  }, { highWaterMark: 0 });
}
const problem = (status: number, code: string, message: string, headers?: Record<string, string>) => Response.json({ error: { code, message } }, { status, headers });

export function createApi() {
  const routes = loadRoutes();
  const answer = async (req: IncomingMessage): Promise<Response> => {
    const url = new URL(env.appUrl + req.url), found = match(routes, url.pathname), method = req.method ?? "GET";
    if (!found) return problem(404, "not_found", "There is nothing at this address.");
    const handler = Object.hasOwn(found.handlers, method) ? found.handlers[method] : method === "HEAD" ? found.handlers.GET : undefined;
    if (!handler) return problem(405, "bad_method", "This address doesn't accept that kind of request.", { Allow: ["GET", "POST", "PUT", "PATCH", "DELETE"].filter((m) => found.handlers[m]).join(", ") });
    if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) return problem(413, "too_big", "That is too large to send.");
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) for (const x of [v ?? []].flat()) headers.append(k, x);
    const body = method === "GET" || method === "HEAD" ? undefined : bodyOf(req);
    return handler(new ApiRequest(url, { method, headers, body, duplex: "half" }), { params: Promise.resolve(found.params) });
  };
  /** Answers /api/... requests. Returns false for anything else, which belongs to the frontend. */
  return (req: IncomingMessage, res: ServerResponse) => {
    if (!/^\/api(\/|\?|$)/.test(req.url ?? "")) return false;
    void (async () => {
      const out = await answer(req);
      const data = Buffer.from(await out.arrayBuffer());
      res.statusCode = out.status;
      out.headers.forEach((v, k) => { if (k !== "set-cookie") res.setHeader(k, v); });
      const cookies = out.headers.getSetCookie();
      // The app gets the same values without the browser rules, and stores them itself (see lib/web.ts).
      if (cookies.length && req.headers["x-oc-client"] === "app") res.setHeader("X-OC-Set-Cookie", cookies.map((c) => c.split(";")[0]).filter((c) => !c.startsWith("oc_admin=")).join("; "));
      else if (cookies.length) res.setHeader("Set-Cookie", cookies);
      if (out.status !== 204 && out.status !== 304 && !res.hasHeader("content-length")) res.setHeader("Content-Length", data.length);
      res.end(req.method === "HEAD" ? undefined : data);
    })().catch((e) => {
      console.error("[api]", req.method, e?.code ?? "", e?.stack?.split("\n").slice(0, 6).join("\n"));
      if (res.headersSent) return res.destroy();
      res.statusCode = 500; res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: { code: "server_error", message: "Something broke on our side. Try again." } }));
    });
    return true;
  };
}
