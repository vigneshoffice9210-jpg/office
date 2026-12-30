import { adminRoute, notFound } from "@/lib/http";
import { decryptOr } from "@/lib/crypto";
import { db } from "@/lib/db";
import { loadPhoto } from "@/lib/storage";
import { mediaResponse } from "@/lib/voice";
/** Staff can open only files a member attached to this report. */
export const GET = adminRoute("moderator", async ({ req, params }) => {
  const r = await db.one("SELECT evidence_enc FROM reports WHERE id = ?", [params.id]);
  const items: { photo?: string }[] = r ? JSON.parse(decryptOr(r.evidence_enc, `reports.evidence:${params.id}`, "[]")) : [];
  if (!items.some((x) => x.photo === params.mid)) throw notFound("That photo");
  return mediaResponse(await loadPhoto(`${params.mid}.bin`), req.headers.get("range"), "private, no-store");
});
