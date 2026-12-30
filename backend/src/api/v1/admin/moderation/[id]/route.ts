import { z } from "zod";
import { adminRoute, ApiError, notFound } from "@/lib/http";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { tx } from "@/lib/db";
const schema = z.object({ decision: z.enum(["approve", "reject"]), rejectPhotos: z.array(z.uuid()).max(6).default([]), note: z.string().trim().max(300).default("") })
  .refine((i) => i.decision === "approve" || i.note.length >= 5, { message: "Tell the member what to change.", path: ["note"] });
export const POST = adminRoute("moderator", async ({ admin, params, body }) => {
  const i = await body(schema);
  const was = await tx(async (t) => {
    const p = await t.one("SELECT moderation_status s FROM profiles WHERE user_id = ? AND moderation_status IN ('pending','approved') FOR UPDATE", [params.id]);
    if (!p) throw notFound("That profile");
    if (i.rejectPhotos.length) await t.run("UPDATE profile_photos SET moderation_status = 'rejected' WHERE user_id = ? AND id IN (?)", [params.id, i.rejectPhotos]);
    if (i.decision === "approve") {
      await t.run("UPDATE profile_photos SET moderation_status = 'approved' WHERE user_id = ? AND moderation_status = 'pending'", [params.id]);
      const left = await t.one("SELECT COUNT(*) n FROM profile_photos WHERE user_id = ? AND moderation_status = 'approved'", [params.id]);
      if (!Number(left.n)) throw new ApiError(400, "no_photo", "A profile needs at least one approved photo. Send it back instead.");
    }
    await t.run("UPDATE profiles SET moderation_status = ?, needs_review = 0, moderation_note = ? WHERE user_id = ?", [i.decision === "approve" ? "approved" : "rejected", i.decision === "reject" ? i.note : null, params.id]);
    await audit(admin.id, `profile.${i.decision}`, "user", params.id, i.rejectPhotos.length ? `${i.rejectPhotos.length} photo(s) rejected` : "", t);
    return p.s;
  });
  if (i.decision === "reject") await notify(params.id, "profile_rejected", { note: i.note });
  else if (was === "pending") await notify(params.id, "profile_approved", {});
  if (i.decision === "approve" && i.rejectPhotos.length) await notify(params.id, "photo_rejected", {});
});
