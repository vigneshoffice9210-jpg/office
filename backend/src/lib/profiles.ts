import { z } from "zod";
import { countryName, COUNTRY_CODES, GENDERS, INTENTIONS, INTERESTS, labelOf, LANGUAGES, MAX_PHOTOS } from "../shared/options";
import { DEFAULT_PREFERENCES, DETAILS, HEIGHT, heightLabel, type Details } from "../shared/filters";
import type { Me, Preferences, ProfileCard } from "../shared/types";
import { blindIndex, decrypt, decryptOr, encrypt } from "./crypto";
import { db, type Db } from "./db";
import { ApiError } from "./errors";

const ids = (l: readonly { id: string }[]) => l.map((x) => x.id) as [string, ...string[]];
const text = (max: number, what: string) => z.string().trim().max(max, `${what} can be up to ${max} characters.`);

export const profileSchema = z.object({
  displayName: text(40, "Your name").min(2, "Enter the name you want people to see."),
  gender: z.enum(ids(GENDERS), "Choose how you identify."),
  bio: text(500, "Your bio"),
  profession: text(80, "Your profession"),
  designation: text(80, "Your job title"),
  city: text(80, "City").min(2, "Enter your city."),
  countryCode: z.enum(COUNTRY_CODES, "Choose your country."),
  languages: z.array(z.enum(LANGUAGES)).max(8, "Choose up to 8 languages."),
  interests: z.array(z.enum(INTERESTS)).min(3, "Choose at least 3 interests.").max(10, "Choose up to 10 interests."),
  intention: z.enum(ids(INTENTIONS), "Choose what you're looking for."),
  heightCm: z.number().int().min(HEIGHT.lowest).max(HEIGHT.highest).nullable().default(null),
  details: z.object(Object.fromEntries(DETAILS.map((d) => [d.id, z.enum(ids(d.options)).optional()]))).default({}),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const preferencesSchema = z.object({
  minAge: z.number().int().min(18, "The youngest age is 18.").max(99),
  maxAge: z.number().int().min(18).max(99),
  genders: z.array(z.enum(ids(GENDERS))).min(1, "Choose who you'd like to meet."),
  scope: z.enum(["anywhere", "country", "city", "choose"]),
  countries: z.array(z.enum(COUNTRY_CODES)).max(10, "Choose up to 10 countries.").default([]),
  includeOwnCompany: z.boolean(),
  intentions: z.array(z.enum(ids(INTENTIONS))).max(INTENTIONS.length).default([]),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length).default([]),
  languages: z.array(z.enum(LANGUAGES)).max(LANGUAGES.length).default([]),
  minHeight: z.number().int().min(HEIGHT.min).max(HEIGHT.max).nullable().default(null),
  maxHeight: z.number().int().min(HEIGHT.min).max(HEIGHT.max).nullable().default(null),
  details: z.object(Object.fromEntries(DETAILS.map((d) => [d.id, z.array(z.enum(ids(d.options))).max(d.options.length).optional()]))).default({}),
  minPhotos: z.number().int().min(1).max(MAX_PHOTOS).default(1),
  hasBio: z.boolean().default(false), activeWeek: z.boolean().default(false), newMembers: z.boolean().default(false), widen: z.boolean().default(true),
}).refine((p) => p.scope !== "choose" || p.countries.length > 0, { message: "Add at least one country.", path: ["countries"] })
  .refine((p) => !p.minHeight || !p.maxHeight || p.maxHeight >= p.minHeight, { message: "The tallest height must be more than the shortest.", path: ["maxHeight"] })
  .refine((p) => p.maxAge >= p.minAge, { message: "The oldest age must be higher than the youngest.", path: ["maxAge"] });

export const dobSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth.")
  .refine((v) => { const d = new Date(v + "T00:00:00Z"); return !isNaN(+d) && d.toISOString().startsWith(v); }, "Enter a real date.")
  .refine((v) => ageOn(v) >= 18, "OfficeCrush is only for people aged 18 and over.").refine((v) => ageOn(v) < 100, "Check the year you entered.");

export function ageOn(dob: string, now = new Date()): number {
  const [y, m, d] = dob.split("-").map(Number);
  const before = now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d);
  return now.getUTCFullYear() - y - (before ? 1 : 0);
}

const ctx = (col: string, id: string) => `profiles.${col}:${id}`;
export const index = {
  gender: (g: string) => blindIndex(g, "gender"),
  year: (y: number | string) => blindIndex(String(y), "birth_year"),
  country: (c: string) => blindIndex(c, "country"),
  city: (city: string, c: string) => blindIndex(`${city.trim().toLowerCase()}|${c}`, "city"),
};

export async function createProfile(t: Db, userId: string, displayName: string, dob: string) {
  await t.run("INSERT INTO profiles (user_id, display_name_enc, date_of_birth_enc, birth_year_bidx) VALUES (?,?,?,?)",
    [userId, encrypt(displayName, ctx("display_name", userId)), encrypt(dob, ctx("date_of_birth", userId)), index.year(dob.slice(0, 4))]);
}
export async function saveProfile(t: Db, userId: string, p: ProfileInput) {
  const e = (col: string, v: string) => (v ? encrypt(v, ctx(col, userId)) : null);
  // Edits to an approved profile stay live but go back in the review queue.
  await t.run(
    `UPDATE profiles SET display_name_enc=?, gender_enc=?, gender_bidx=?, bio_enc=?, profession_enc=?, designation_enc=?, city_enc=?, city_bidx=?,
     country_enc=?, country_bidx=?, languages_enc=?, interests_enc=?, intention_enc=?, about_enc=?, needs_review = 1 WHERE user_id=?`,
    [e("display_name", p.displayName), e("gender", p.gender), index.gender(p.gender), e("bio", p.bio), e("profession", p.profession),
      e("designation", p.designation), e("city", p.city), index.city(p.city, p.countryCode), e("country", p.countryCode), index.country(p.countryCode),
      e("languages", JSON.stringify(p.languages)), e("interests", JSON.stringify(p.interests)), e("intention", p.intention), e("about", JSON.stringify({ heightCm: p.heightCm, details: p.details })), userId]);
}

export interface PlainProfile extends ProfileInput { userId: string; dob: string; age: number; domainId: string; isDemo: boolean; row: any; details: Details }
export const PROFILE_SELECT = `SELECT p.*, u.is_demo, u.account_status, d.id domain_id FROM profiles p
  JOIN users u ON u.id = p.user_id JOIN company_domains d ON d.id = u.company_domain_id`;

export function openProfile(row: any): PlainProfile {
  const id = row.user_id as string;
  const o = (col: string) => decryptOr(row[`${col}_enc`], ctx(col, id));
  const dob = o("date_of_birth"), about = JSON.parse(o("about") || "{}");
  return {
    userId: id, dob, age: ageOn(dob), displayName: o("display_name"), gender: o("gender"), bio: o("bio"), profession: o("profession"),
    designation: o("designation"), city: o("city"), countryCode: o("country") as ProfileInput["countryCode"],
    languages: JSON.parse(o("languages") || "[]"), interests: JSON.parse(o("interests") || "[]"), intention: o("intention"),
    heightCm: about.heightCm ?? null, details: about.details ?? {},
    domainId: row.domain_id, isDemo: !!row.is_demo, row,
  };
}
export async function getProfile(userId: string, t: Db = db): Promise<PlainProfile> {
  const row = await t.one(`${PROFILE_SELECT} WHERE p.user_id = ?`, [userId]);
  if (!row) throw new ApiError(404, "not_found", "That profile could not be found.");
  return openProfile(row);
}

export async function savePreferences(t: Db, userId: string, p: Preferences) {
  const blob = encrypt(JSON.stringify(p), `preferences.preferences:${userId}`);
  await t.run("INSERT INTO preferences (user_id, preferences_enc) VALUES (?,?) ON DUPLICATE KEY UPDATE preferences_enc = ?", [userId, blob, blob]);
}
export const openPreferences = (userId: string, enc: string): Preferences => ({ ...DEFAULT_PREFERENCES, ...JSON.parse(decrypt(enc, `preferences.preferences:${userId}`)) });
export async function getPreferences(userId: string): Promise<Preferences | null> {
  const r = await db.one("SELECT preferences_enc FROM preferences WHERE user_id = ?", [userId]);
  return r && openPreferences(userId, r.preferences_enc);
}

/** Approved photo ids per user, in order. */
export async function photosOf(userIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!userIds.length) return out;
  for (const r of await db.all("SELECT id, user_id FROM profile_photos WHERE user_id IN (?) AND moderation_status = 'approved' ORDER BY sort_order, id", [userIds]))
    out.set(r.user_id, [...(out.get(r.user_id) ?? []), r.id]);
  return out;
}

/** The only shape in which another member's profile leaves the server. No email, domain or birth date. */
export function toCard(p: PlainProfile, photos: string[], viewerInterests: string[] = []): ProfileCard {
  return {
    id: p.userId, displayName: p.displayName, age: p.age, gender: labelOf(GENDERS, p.gender), bio: p.bio, profession: p.profession,
    designation: p.designation, city: p.city, country: p.countryCode ? countryName(p.countryCode) : "", languages: p.languages, interests: p.interests,
    sharedInterests: p.interests.filter((i) => viewerInterests.includes(i)), intention: labelOf(INTENTIONS, p.intention),
    photos, isDemo: p.isDemo,
    more: [...(p.heightCm ? [{ label: "Height", value: heightLabel(p.heightCm) }] : []), ...DETAILS.flatMap((d) => (p.details[d.id] ? [{ label: d.label, value: labelOf(d.options, p.details[d.id]) }] : []))],
  };
}

export async function getMe(userId: string): Promise<Me> {
  const p = await getProfile(userId);
  const u = await db.one("SELECT email_enc FROM users WHERE id = ?", [userId]);
  const pref = await db.one("SELECT 1 x FROM preferences WHERE user_id = ?", [userId]);
  const photo = await db.one("SELECT id FROM profile_photos WHERE user_id = ? AND moderation_status <> 'rejected' ORDER BY sort_order, id LIMIT 1", [userId]);
  return {
    id: userId, email: decrypt(u.email_enc, `users.email:${userId}`),
    onboarding: !p.gender || !photo ? "profile" : !pref ? "preferences" : "done",
    moderation: p.row.moderation_status, moderationNote: p.row.moderation_note, hidden: p.row.visibility_status === "hidden",
    displayName: p.displayName, photo: photo?.id ?? null,
  };
}

export const reviewRequired = async () =>
  (await db.one("SELECT setting_value v FROM settings WHERE setting_key = 'require_profile_review'"))?.v !== "false";

/** Called whenever onboarding data changes: a complete profile enters review (or goes live when review is off). */
export async function submitIfComplete(userId: string) {
  const me = await getMe(userId);
  if (me.onboarding !== "done" || !["incomplete", "rejected"].includes(me.moderation)) return;
  if (await reviewRequired()) {
    await db.run("UPDATE profiles SET moderation_status = 'pending', needs_review = 1, moderation_note = NULL WHERE user_id = ?", [userId]);
  } else {
    await db.run("UPDATE profiles SET moderation_status = 'approved', moderation_note = NULL WHERE user_id = ?", [userId]);
    await db.run("UPDATE profile_photos SET moderation_status = 'approved' WHERE user_id = ? AND moderation_status = 'pending'", [userId]);
  }
}
