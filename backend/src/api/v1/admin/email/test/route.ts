import { z } from "zod";
import { adminRoute, limit } from "@/lib/http";
import { audit } from "@/lib/audit";
import { sendTest } from "@/lib/mail";
export const POST = adminRoute("super_admin", async ({ admin, body }) => {
  const { to } = await body(z.object({ to: z.email("Enter a full email address.").max(320) }));
  limit(`mailtest:${admin.id}`, 10, 3600);
  await sendTest(to); await audit(admin.id, "email.test", "settings", null, "sent");
});
