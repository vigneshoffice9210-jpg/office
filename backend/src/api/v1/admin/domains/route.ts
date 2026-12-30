import { z } from "zod";
import { adminRoute, ApiError } from "@/lib/http";
import { assertCorporate, normalizeDomain } from "@/lib/domains";
import { newId } from "@/lib/crypto";
import { tx, db } from "@/lib/db";
import { audit } from "@/lib/audit";
export const GET = adminRoute("moderator", async () => (await db.all(
  `SELECT d.id, d.normalized_domain domain, d.verification_status status, (SELECT COUNT(*) FROM users u WHERE u.company_domain_id = d.id) members
   FROM company_domains d ORDER BY d.normalized_domain LIMIT 500`)).map((r) => ({ ...r, members: Number(r.members) })));
/** Blocks a domain before anyone has joined from it. Domains already listed are changed with PATCH, which also logs members out. */
export const POST = adminRoute("admin", async ({ admin, body }) => {
  const i = await body(z.object({ domain: z.string().max(253) }));
  const domain = normalizeDomain(i.domain.trim().replace(/^@/, ""));
  if (!domain) throw new ApiError(400, "bad_domain", "Enter a domain like company.com.");
  assertCorporate(domain);
  await tx(async (t) => {
    if (await t.one("SELECT id FROM company_domains WHERE normalized_domain = ? FOR UPDATE", [domain])) throw new ApiError(409, "exists", `${domain} is already in the list. Block it there.`);
    const id = newId();
    await t.run("INSERT INTO company_domains (id, normalized_domain, verification_status) VALUES (?,?,'suspended')", [id, domain]);
    await audit(admin.id, "domain.suspended", "company_domain", id, domain, t);
  });
});
