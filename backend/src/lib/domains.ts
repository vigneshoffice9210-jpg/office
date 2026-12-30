import { domainToASCII } from "node:url";
import throwaway from "disposable-email-domains";
import { newId } from "./crypto";
import { type Db, db } from "./db";
import { ApiError } from "./errors";

/** Personal mailbox providers. Any other domain counts as a work domain once its owner confirms the emailed code. */
const PUBLIC = new Set(`gmail.com googlemail.com yahoo.com yahoo.co.in yahoo.co.uk yahoo.in yahoo.fr yahoo.de ymail.com rocketmail.com
outlook.com outlook.in hotmail.com hotmail.co.uk hotmail.fr live.com live.in live.co.uk msn.com icloud.com me.com mac.com aol.com
proton.me protonmail.com pm.me zoho.com zohomail.com zohomail.in gmx.com gmx.de gmx.net web.de mail.com mail.ru yandex.com yandex.ru inbox.ru
list.ru bk.ru rediffmail.com rediff.com qq.com 163.com 126.com sina.com foxmail.com naver.com daum.net hanmail.net fastmail.com fastmail.fm
tutanota.com tuta.io tuta.com hey.com hushmail.com lycos.com comcast.net verizon.net att.net sbcglobal.net btinternet.com orange.fr free.fr
laposte.net libero.it t-online.de duck.com mozmail.com mailinator.com guerrillamail.com guerrillamail.net 10minutemail.com tempmail.com
temp-mail.org yopmail.com yopmail.fr trashmail.com sharklasers.com getnada.com dispostable.com maildrop.cc throwawaymail.com moakt.com
mailnesia.com fakeinbox.com mintemail.com emailondeck.com tempail.com mohmal.com discard.email spamgourmet.com mail.tm 1secmail.com`.split(/\s+/));

/** Country versions of the big providers, such as yahoo.com.au. */
const FAMILIES = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|aol|gmx|yandex|rediffmail|protonmail|zohomail|tutanota|mailinator|yopmail|guerrillamail)\.([a-z]{2,3}|(com?|net|org)\.[a-z]{2})$/;
const THROWAWAY = new Set(throwaway);

/** Checks the domain and each parent, so mail.yahoo.com is caught as well as yahoo.com. */
export const isPublicDomain = (d: string) => {
  const parts = d.split(".");
  return parts.slice(0, -1).some((_, i) => { const x = parts.slice(i).join("."); return PUBLIC.has(x) || FAMILIES.test(x) || THROWAWAY.has(x); });
};

export function normalizeDomain(input: string): string | null {
  const d = domainToASCII(input.trim().toLowerCase().replace(/\.$/, ""));
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(d) ? d : null;
}
export function normalizeEmail(input: string): { email: string; domain: string } {
  const t = input.trim();
  const at = t.lastIndexOf("@");
  const local = t.slice(0, at).toLowerCase();
  const domain = at > 0 ? normalizeDomain(t.slice(at + 1)) : null;
  if (!domain || local.length > 64 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local))
    throw new ApiError(400, "invalid_email", "Enter a full work email, like name@company.com.");
  return { email: `${local}@${domain}`, domain };
}
export function assertCorporate(domain: string) {
  if (isPublicDomain(domain))
    throw new ApiError(400, "public_domain", "Personal email providers aren't accepted. Use your work email address.");
}
const blocked = (domain: string) => new ApiError(403, "domain_blocked", `Addresses at ${domain} can't be used here. Contact support if you think that's a mistake.`);
/** The one rule for joining: a work address on a domain staff haven't blocked. */
export async function assertWorkDomain(domain: string) {
  assertCorporate(domain);
  if (await db.one("SELECT id FROM company_domains WHERE normalized_domain = ? AND verification_status = 'suspended'", [domain])) throw blocked(domain);
}
/** Call after the code is confirmed. Records the domain the first time someone joins from it; the domain is all we keep. */
export async function recordDomain(t: Db, domain: string): Promise<string> {
  assertCorporate(domain);
  await t.run("INSERT INTO company_domains (id, normalized_domain) VALUES (?,?) ON DUPLICATE KEY UPDATE id = id", [newId(), domain]);
  const row = await t.one("SELECT id, verification_status s FROM company_domains WHERE normalized_domain = ?", [domain]);
  if (row.s !== "approved") throw blocked(domain);
  return row.id;
}
