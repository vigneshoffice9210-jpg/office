import { z } from "zod";
import { adminRoute, notFound } from "@/lib/http";
import { audit } from "@/lib/audit";
import { dropUser } from "@/lib/realtime";
import { db } from "@/lib/db";
export const PATCH = adminRoute("admin", async ({ admin, params, body }) => {
  const { status } = await body(z.object({ status: z.enum(["approved", "suspended"]) }));
  const r = await db.run("UPDATE company_domains SET verification_status = ? WHERE id = ?", [status, params.id]);
  if (!r.affectedRows) throw notFound("That domain");
  if (status === "suspended") for (const u of await db.all("SELECT id FROM users WHERE company_domain_id = ?", [params.id])) dropUser(u.id);
  await audit(admin.id, `domain.${status}`, "company_domain", params.id);
});
