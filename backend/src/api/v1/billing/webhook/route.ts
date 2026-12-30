import { type ApiRequest } from "@/lib/web";
import { webhook } from "@/lib/billing";
/** Called by Razorpay, so there is no session or origin: the signature over the raw body is the check. An error makes them retry. */
export async function POST(req: ApiRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > 200_000) return new Response(null, { status: 413 });
  try { return new Response(null, { status: (await webhook(await req.text(), req.headers.get("x-razorpay-signature"))) ? 200 : 400 }); }
  catch { return new Response(null, { status: 503 }); }
}
