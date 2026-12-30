import nodemailer from "nodemailer";
import { env } from "./env";
import { ApiError } from "./errors";
import { readSecret } from "./secrets";

export interface Smtp { host: string; port: number; user: string; pass: string; fromName: string; fromEmail: string }
export const smtpSettings = () => readSecret<Smtp>("smtp");
const onThisComputer = (host: string) => ["localhost", "127.0.0.1"].includes(host);

/** Encryption is required, except for a mail server on this same computer. */
const connect = (s: Smtp) => nodemailer.createTransport({
  host: s.host, port: s.port, secure: s.port === 465, requireTLS: s.port !== 465 && !onThisComputer(s.host),
  auth: s.user ? { user: s.user, pass: s.pass } : undefined, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
});
const deliver = (s: Smtp, to: string, subject: string, text: string) => connect(s).sendMail({ from: { name: s.fromName, address: s.fromEmail }, to, subject, text });

/** Without email settings, a site on localhost prints the message in the terminal; a public one refuses to pretend it was sent. */
export async function sendMail(to: string, subject: string, text: string) {
  const s = await smtpSettings(), failed = new ApiError(502, "mail_failed", "We couldn't send the email just now. Try again in a few minutes.");
  if (!s) {
    if (!env.onLocalhost) { console.error("[mail] not set up: add an email server at /admin/email"); throw failed; }
    console.log(`\n----- email (not sent, no email server set up) -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---------------------------------------\n`);
    return;
  }
  try { await deliver(s, to, subject, text); } catch (e: any) { console.error("[mail]", e?.code ?? e?.name, e?.responseCode ?? ""); throw failed; }
}

/** What went wrong, in words staff can act on. The server's own reply isn't shown: it can echo account details. */
function explain(e: any): ApiError {
  const text = e?.code === "EAUTH" ? "The email server didn't accept this username and password. Many providers, including Gmail, need an app password instead of your normal one."
    : e?.code === "EDNS" || e?.code === "ENOTFOUND" ? "That server name doesn't exist. Check the spelling."
    : e?.code === "EENVELOPE" || e?.code === "EMESSAGE" ? "The email server refused this sender or recipient. The sender address usually has to belong to the account you log in with."
    : "Couldn't make a secure connection to that server. Check the server name and port: usually 587, or 465.";
  return new ApiError(400, "mail_check", text);
}
export async function checkSmtp(s: Smtp) { try { await connect(s).verify(); } catch (e) { throw explain(e); } }
export async function sendTest(to: string) {
  const s = await smtpSettings();
  if (!s) throw new ApiError(400, "mail_check", "Save your email server first.");
  try { await deliver(s, to, "Test email from OfficeCrush", "Your email settings work. Members will get their sign-up and password codes from this address."); } catch (e) { throw explain(e); }
}
