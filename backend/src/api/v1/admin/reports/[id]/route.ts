import { z } from "zod";
import { adminRoute, ApiError, hasRole, notFound } from "@/lib/http";
import { audit } from "@/lib/audit";
import { setAccountStatus } from "@/lib/moderation";
import { db } from "@/lib/db";
export const PATCH = adminRoute("moderator", async ({ admin, params, body }) => {
  const i = await body(z.object({ status: z.enum(["resolved", "dismissed"]), resolution: z.string().trim().min(5, "Write a short outcome.").max(500), suspend: z.boolean().default(false) }));
  if (i.suspend && !hasRole(admin.role, "admin")) throw new ApiError(403, "forbidden", "Only administrators can suspend members.");
  const r = await db.one("SELECT reported_user_id u FROM reports WHERE id = ? AND status = 'open'", [params.id]);
  if (!r) throw notFound("That open report");
  if (i.suspend && r.u) await setAccountStatus(admin.id, r.u, "suspended", `Report ${params.id}`);
  await db.run("UPDATE reports SET status = ?, resolution = ?, reviewed_by = ?, resolved_at = NOW(3) WHERE id = ?", [i.status, i.resolution, admin.id, params.id]);
  await audit(admin.id, `report.${i.status}`, "report", params.id, i.resolution);
});
