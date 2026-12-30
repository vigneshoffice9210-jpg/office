import { z } from "zod";
import { adminRoute, ApiError } from "@/lib/http";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";
import { checkSmtp, smtpSettings } from "@/lib/mail";
import { removeSecret, writeSecret } from "@/lib/secrets";
const schema = z.object({
  host: z.string().trim().toLowerCase().max(200).regex(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/, "Enter a server name, like smtp.example.com."),
  port: z.number("Enter a number.").int().min(1, "Enter a port, usually 587.").max(65535, "Enter a port, usually 587."),
  user: z.string().trim().max(320), pass: z.string().max(500).default(""),
  fromName: z.string().trim().min(1, "Enter a name.").max(60).regex(/^[^\r\n<>"]*$/, "Leave out quotes and brackets."), fromEmail: z.email("Enter a full email address.").max(320),
});
/** The password never leaves the server: this says only whether one is set. */
export const GET = adminRoute("admin", async () => {
  const s = await smtpSettings();
  return { saved: !!s, local: env.onLocalhost, host: s?.host ?? "", port: s?.port ?? 587, user: s?.user ?? "", hasPass: !!s?.pass, fromName: s?.fromName ?? "OfficeCrush", fromEmail: s?.fromEmail ?? "" };
});
/** An empty password keeps the saved one, but only for the same server and username, so it can't be sent somewhere new. */
export const PUT = adminRoute("super_admin", async ({ admin, body }) => {
  const i = await body(schema), old = await smtpSettings(), same = !!old && old.host === i.host && old.port === i.port && old.user === i.user;
  if (i.user && !i.pass && !(same && old.pass)) throw new ApiError(400, "invalid", "Enter the password for this server and username.");
  const s = { ...i, pass: i.user ? i.pass || old!.pass : "" };
  await checkSmtp(s); await writeSecret("smtp", s);
  await audit(admin.id, "email.settings", "settings", null, `${i.host}:${i.port}${i.pass ? ", password replaced" : ""}`);
});
export const DELETE = adminRoute("super_admin", async ({ admin }) => { await removeSecret("smtp"); await audit(admin.id, "email.settings", "settings", null, "removed"); });
