import { z } from "zod";
import { adminRoute, notFound } from "@/lib/http";
import { audit } from "@/lib/audit";
import { decrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
/** Returns one member's email. The reason is written to the audit log before anything is returned. */
export const POST = adminRoute("admin", async ({ admin, params, body }) => {
  const { reason } = await body(z.object({ reason: z.string().trim().min(5, "Give a short reason. It goes in the audit log.").max(300) }));
  const u = await db.one("SELECT email_enc FROM users WHERE id = ?", [params.id]);
  if (!u) throw notFound("That member");
  await audit(admin.id, "user.reveal", "user", params.id, reason);
  return { email: decrypt(u.email_enc, `users.email:${params.id}`) };
});
