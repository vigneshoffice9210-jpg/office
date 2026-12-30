import "dotenv/config";
import { readFile } from "node:fs/promises";
import { recordDomain } from "../src/lib/domains";
import { encrypt, newId } from "../src/lib/crypto";
import { closeDb, db, tx } from "../src/lib/db";
import { env } from "../src/lib/env";
import { emailIndex } from "../src/lib/otp";
import { hashPassword } from "../src/lib/password";
import { createProfile, savePreferences, saveProfile } from "../src/lib/profiles";
import { DEFAULT_PREFERENCES } from "../src/shared/filters";
import { savePhoto } from "../src/lib/storage";

/** Example members for local use. They share a public password, so this refuses to run on a real site. */
const PASSWORD = "office-demo-2026";
const DOMAINS = ["northwind.example", "bluepeak.example", "harborpine.example"];
type P = [name: string, year: number, gender: string, job: string, city: string, cc: any, bio: string, interests: any[], intention: string];
const PEOPLE: P[] = [
  ["Ava", 1997, "woman", "Product designer", "Chennai", "IN", "I sketch strangers' dogs on the train. Yours could be next.", ["Coffee", "Design", "Dogs", "Live music", "Travel"], "long_term"],
  ["Leo", 1993, "man", "Tax adviser", "Bengaluru", "IN", "Yes, tax. Ask me about the best deduction story I know.", ["Coffee", "Cooking", "Running", "Films", "Travel"], "open"],
  ["Noor", 1999, "woman", "Data analyst", "Dubai", "AE", "I make spreadsheets for holidays and then ignore them.", ["Travel", "Food markets", "Podcasts", "Photography", "Swimming"], "open"],
  ["Sam", 1991, "man", "Architect", "Chennai", "IN", "Weekend plans: old buildings, new restaurants.", ["Art", "Design", "Cycling", "Cooking", "Photography"], "long_term"],
  ["Ingrid", 1995, "woman", "Lawyer", "Oslo", "NO", "I will read the terms and conditions of your board game.", ["Hiking", "Board games", "Coffee", "Reading", "Swimming"], "long_term"],
  ["Mei", 1998, "woman", "Software engineer", "Singapore", "SG", "Looking for someone to split three desserts with.", ["Food markets", "Gaming", "Films", "Coffee", "Travel"], "open"],
  ["Tara", 1996, "woman", "Recruiter", "Mumbai", "IN", "Professionally nosy. Off the clock I dance badly.", ["Dancing", "Live music", "Theatre", "Yoga", "Travel"], "casual"],
  ["Dev", 2000, "man", "Accountant", "Hyderabad", "IN", "Opening batter for the office team. Average: do not ask.", ["Cricket", "Gym", "Podcasts", "Food markets", "Gaming"], "unsure"],
  ["Rosa", 1992, "woman", "Researcher", "Madrid", "ES", "I collect postcards other people wrote.", ["Writing", "Reading", "Coffee", "Languages", "Travel"], "long_term"],
  ["Kim", 1994, "nonbinary", "Buyer", "London", "GB", "Allotment owner with too many courgettes.", ["Gardening", "Cooking", "Cats", "Live music", "Cycling"], "open"],
  ["Arjun", 1995, "man", "Consultant", "Chennai", "IN", "Three airports a week, one very neglected guitar.", ["Live music", "Travel", "Running", "Coffee", "Startups"], "long_term"],
  ["Elena", 1993, "woman", "Finance manager", "Berlin", "DE", "Sundays are for long lunches and no phones.", ["Cooking", "Art", "Hiking", "Films", "Languages"], "long_term"],
];
/** Height and optional details, in the same order as PEOPLE. */
const about = (heightCm: number, education: string, children: string, smoking: string, drinking: string, exercise: string, diet: string, zodiac: string) => ({ heightCm, details: { education, children, smoking, drinking, exercise, diet, zodiac } });
const ABOUT = [
  about(165, "bachelors", "want", "never", "social", "often", "vegetarian", "aries"), about(180, "masters", "open", "never", "social", "often", "everything", "aries"),
  about(168, "bachelors", "unsure", "never", "never", "sometimes", "everything", "aries"), about(183, "masters", "want", "social", "social", "often", "everything", "aries"),
  about(174, "masters", "dont_want", "never", "special", "daily", "pescatarian", "aries"), about(160, "bachelors", "open", "never", "special", "rarely", "everything", "aries"),
  about(163, "bachelors", "dont_want", "social", "often", "often", "vegetarian", "aries"), about(177, "bachelors", "unsure", "quitting", "social", "daily", "everything", "aries"),
  about(170, "doctorate", "have", "never", "social", "sometimes", "everything", "aries"), about(172, "diploma", "dont_want", "never", "special", "often", "vegan", "aries"),
  about(178, "masters", "want", "never", "never", "often", "vegetarian", "aries"), about(171, "masters", "have", "never", "often", "sometimes", "everything", "aries"),
];
async function main() {
  if (process.env.NODE_ENV === "production" || !/^http:\/\/localhost/.test(env.appUrl)) throw new Error("Example data is only for http://localhost.");
  if (await db.one("SELECT id FROM company_domains WHERE normalized_domain = ?", [DOMAINS[0]])) {
    // Refresh the example members' pictures and fill in optional details they don't have yet; nothing else changes.
    for (const [i, [name]] of PEOPLE.entries()) {
      const p = await db.one("SELECT x.storage_key k, u.id FROM profile_photos x JOIN users u ON u.id = x.user_id WHERE u.email_bidx = ? AND u.is_demo = 1 ORDER BY x.sort_order, x.id LIMIT 1", [emailIndex(`${name.toLowerCase()}@${DOMAINS[i % 3]}`)]);
      if (!p) continue;
      await savePhoto(p.k, await readFile(`../frontend/public/portraits/${i + 1}.webp`));
      await db.run("UPDATE profiles SET about_enc = ? WHERE user_id = ? AND about_enc IS NULL", [encrypt(JSON.stringify(ABOUT[i]), `profiles.about:${p.id}`), p.id]);
    }
    console.log("Example data is already there. Its pictures and details are up to date."); return;
  }
  const domains = await tx(async (t) => { const ids: string[] = []; for (const domain of DOMAINS) ids.push(await recordDomain(t, domain)); return ids; });
  const hash = await hashPassword(PASSWORD), users: string[] = [];
  for (const [i, [name, year, gender, profession, city, countryCode, bio, interests, intention]] of PEOPLE.entries()) {
    const id = newId(), photo = newId(), email = `${name.toLowerCase()}@${DOMAINS[i % 3]}`;
    await savePhoto(`${photo}.bin`, await readFile(`../frontend/public/portraits/${i + 1}.webp`));
    await tx(async (t) => {
      await t.run("INSERT INTO users (id, email_enc, email_bidx, password_hash, company_domain_id, is_demo, email_verified_at) VALUES (?,?,?,?,?,1,NOW(3))", [id, encrypt(email, `users.email:${id}`), emailIndex(email), hash, domains[i % 3]]);
      await createProfile(t, id, name, `${year}-04-1${i % 9}`);
      await saveProfile(t, id, { displayName: name, gender, bio, profession, designation: "", city, countryCode, languages: ["English"], interests, intention, ...ABOUT[i] });
      await savePreferences(t, id, { ...DEFAULT_PREFERENCES, minAge: 18, maxAge: 60, genders: ["woman", "man", "nonbinary", "other"] });
      await t.run("INSERT INTO profile_photos (id, user_id, storage_key, moderation_status) VALUES (?,?,?,'approved')", [photo, id, `${photo}.bin`]);
      await t.run("UPDATE profiles SET moderation_status = 'approved', needs_review = 0 WHERE user_id = ?", [id]);
    });
    users.push(id);
  }
  // Noor and Mei already like Ava; Ava already likes Leo, so logging in as Leo shows a like to return.
  for (const [a, b] of [[2, 0], [5, 0], [0, 1], [8, 1]]) await db.run("INSERT INTO swipes (id, sender_id, receiver_id, action) VALUES (?,?,?,'like')", [newId(), users[a], users[b]]);
  console.log(`Added ${PEOPLE.length} example members. Try ava@northwind.example and leo@bluepeak.example, password ${PASSWORD}`);
}
main().then(closeDb).catch((e) => { console.error(e.message); process.exit(1); });
