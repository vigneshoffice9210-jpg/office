import { extrasOn, fitsExtras } from "../shared/filters";
import type { ProfileCard } from "../shared/types";
import { newId } from "./crypto";
import { db, tx, type Db } from "./db";
import { ApiError, notFound } from "./errors";
import { notify } from "./notify";
import { getPreferences, getProfile, index, openPreferences, openProfile, photosOf, PROFILE_SELECT, toCard, type PlainProfile } from "./profiles";
import { readQuota, spendSwipe } from "./quota";
import { closeConversation, emitTo } from "./realtime";
import type { Preferences } from "../shared/types";

const LIVE = "u.account_status = 'active' AND p.visibility_status = 'visible' AND p.moderation_status = 'approved' AND d.verification_status = 'approved'";
const NOT_BLOCKED = `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_user_id = p.user_id) OR (b.blocker_id = p.user_id AND b.blocked_user_id = ?))`;

const accepts = (pref: Preferences, me: PlainProfile, other: PlainProfile) =>
  other.age >= pref.minAge && other.age <= pref.maxAge && pref.genders.includes(other.gender) &&
  (pref.includeOwnCompany || me.domainId !== other.domainId) &&
  (pref.scope === "anywhere" || (pref.scope === "choose" ? pref.countries.includes(other.countryCode) : me.countryCode === other.countryCode && (pref.scope === "country" || me.city.trim().toLowerCase() === other.city.trim().toLowerCase())));

export async function requireApproved(userId: string) {
  const p = await getProfile(userId);
  if (p.row.moderation_status !== "approved") throw new ApiError(403, "in_review", "Your profile needs to be approved before you can do this.");
  return p;
}

/**
 * SQL narrows by keyed hashes (gender, birth year, place), then exact age and the other person's own
 * preferences are checked on the decrypted rows. The cursor is the last row scanned, not the last one returned.
 * The optional filters only narrow what this member sees; they never hide this member from others. With "show more
 * people" on, a second pass (cursor "w…") returns those who fit everything except the optional filters.
 */
export async function discover(userId: string, cursor: string | null): Promise<{ profiles: ProfileCard[]; cursor: string | null }> {
  const me = await requireApproved(userId);
  const pref = await getPreferences(userId);
  if (!pref) throw new ApiError(400, "no_preferences", "Set your preferences first.");
  if ((await readQuota(userId))?.left === 0) return { profiles: [], cursor: null };
  const wider = !!cursor?.startsWith("w"), canWiden = pref.widen && extrasOn(pref) > 0;
  if (wider && !canWiden) return { profiles: [], cursor: null };
  const thisYear = new Date().getUTCFullYear();
  const years: string[] = [];
  for (let a = pref.minAge; a <= pref.maxAge + 1; a++) years.push(index.year(thisYear - a));

  const where = [LIVE, NOT_BLOCKED, "p.user_id <> ?", "NOT EXISTS (SELECT 1 FROM swipes s WHERE s.sender_id = ? AND s.receiver_id = p.user_id)",
    "p.gender_bidx IN (?)", "p.birth_year_bidx IN (?)"];
  const params: (string | string[])[] = [userId, userId, userId, userId, pref.genders.map(index.gender), years];
  if (pref.scope === "country") { where.push("p.country_bidx = ?"); params.push(index.country(me.countryCode)); }
  if (pref.scope === "choose") { where.push("p.country_bidx IN (?)"); params.push(pref.countries.map(index.country)); }
  if (pref.scope === "city") { where.push("p.city_bidx = ?"); params.push(index.city(me.city, me.countryCode)); }
  if (!pref.includeOwnCompany) { where.push("d.id <> ?"); params.push(me.domainId); }

  const BATCH = 60, WANT = 12;
  const found: PlainProfile[] = [];
  let next = wider ? cursor!.slice(1) || null : cursor;
  for (let round = 0; round < 5 && found.length < WANT; round++) {
    const rows = await db.all(
      `${PROFILE_SELECT.replace("p.*,", "p.*, pr.preferences_enc, TIMESTAMPDIFF(DAY, u.last_active_at, NOW()) active_days, TIMESTAMPDIFF(DAY, u.created_at, NOW()) joined_days, (SELECT COUNT(*) FROM profile_photos ph WHERE ph.user_id = p.user_id AND ph.moderation_status = 'approved') photo_count,")} JOIN preferences pr ON pr.user_id = p.user_id
       WHERE ${where.join(" AND ")} ${next ? "AND p.user_id < ?" : ""} ORDER BY p.user_id DESC LIMIT ${BATCH}`, next ? [...params, next] : params);
    for (const r of rows) {
      const other = openProfile(r);
      if (accepts(pref, me, other) && accepts(openPreferences(other.userId, r.preferences_enc), other, me)
        && fitsExtras(pref, { ...other, photoCount: Number(r.photo_count), activeDays: r.active_days, joinedDays: r.joined_days }) !== wider) found.push(other);
    }
    next = rows.length === BATCH ? rows[rows.length - 1].user_id : null;
    if (!next) break;
  }
  // Rows are read newest first and stay that way: people who joined most recently lead the deck.
  const photos = await photosOf(found.map((p) => p.userId));
  const following = wider ? next && `w${next}` : next ?? (canWiden ? "w" : null);
  return { profiles: found.map((p) => ({ ...toCard(p, photos.get(p.userId) ?? [], me.interests), ...(wider && { outside: true }) })), cursor: following };
}

async function liveTarget(t: Db, viewer: string, target: string) {
  return t.one(`${PROFILE_SELECT} WHERE p.user_id = ? AND ${LIVE} AND ${NOT_BLOCKED}`, [target, viewer, viewer]);
}

export async function swipe(userId: string, targetId: string, action: "like" | "pass") {
  if (userId === targetId) throw new ApiError(400, "self", "You can't like your own profile.");
  const me = await requireApproved(userId);
  const [one, two] = [userId, targetId].sort();
  const result = await tx(async (t) => {
    // Locking both accounts in a fixed order makes two simultaneous likes run one after the other.
    await t.all("SELECT id FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE", [one, two]);
    const row = await liveTarget(t, userId, targetId);
    if (!row) throw notFound("That profile");
    const existing = await t.one("SELECT id, action FROM swipes WHERE sender_id = ? AND receiver_id = ? FOR UPDATE", [userId, targetId]);
    // A pass can later become a like (from the Likes page). A like can't be taken back; unmatch instead.
    // Only a first decision about someone counts towards the free limit.
    const quota = existing ? undefined : await spendSwipe(userId, t);
    if (!existing) await t.run("INSERT INTO swipes (id, sender_id, receiver_id, action) VALUES (?,?,?,?)", [newId(), userId, targetId, action]);
    else if (existing.action === "pass" && action === "like") await t.run("UPDATE swipes SET action = 'like' WHERE id = ?", [existing.id]);
    if (action === "pass") return { matched: false as const, quota };

    const match = await t.one("SELECT m.id, m.status, c.id cid FROM matches m JOIN conversations c ON c.match_id = m.id WHERE m.user_one_id = ? AND m.user_two_id = ? FOR UPDATE", [one, two]);
    if (match) return match.status === "active" ? { matched: true as const, isNew: false, conversationId: match.cid as string, other: openProfile(row), quota } : { matched: false as const, quota };
    const back = await t.one("SELECT id FROM swipes WHERE sender_id = ? AND receiver_id = ? AND action = 'like' FOR UPDATE", [targetId, userId]);
    if (!back) return { matched: false as const, quota, liked: !existing || existing.action === "pass" };
    const matchId = newId(), conversationId = newId();
    await t.run("INSERT INTO matches (id, user_one_id, user_two_id) VALUES (?,?,?)", [matchId, one, two]);
    await t.run("INSERT INTO conversations (id, match_id) VALUES (?,?)", [conversationId, matchId]);
    return { matched: true as const, isNew: true, quota, conversationId, other: openProfile(row) };
  });
  if (!result.matched) {
    if (result.liked) emitTo(targetId, "like:new", {});
    return { matched: false, quota: result.quota };
  }
  const photos = await photosOf([userId, targetId]);
  if (result.isNew) {
    await notify(targetId, "match", { name: me.displayName, conversationId: result.conversationId });
    emitTo(targetId, "match:new", { conversationId: result.conversationId, name: me.displayName, photo: photos.get(userId)?.[0] ?? null });
  }
  return { matched: true, quota: result.quota, conversationId: result.conversationId, name: result.other.displayName, photo: photos.get(targetId)?.[0] ?? null };
}

export async function likesReceived(userId: string): Promise<ProfileCard[]> {
  const me = await requireApproved(userId);
  const rows = await db.all(
    `${PROFILE_SELECT} JOIN swipes l ON l.sender_id = p.user_id AND l.receiver_id = ? AND l.action = 'like'
     WHERE ${LIVE} AND ${NOT_BLOCKED} AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.sender_id = ? AND s.receiver_id = p.user_id)
     ORDER BY l.created_at DESC LIMIT 60`, [userId, userId, userId, userId]);
  const photos = await photosOf(rows.map((r) => r.user_id));
  return rows.map(openProfile).map((p) => toCard(p, photos.get(p.userId) ?? [], me.interests));
}

/** An active match the user belongs to, or 404. Every chat and call operation goes through this. */
export async function membership(conversationId: string, userId: string, t: Db = db) {
  const r = await t.one(
    `SELECT c.id, c.match_id, IF(m.user_one_id = ?, m.user_two_id, m.user_one_id) other FROM conversations c JOIN matches m ON m.id = c.match_id
     JOIN users ou ON ou.id = IF(m.user_one_id = ?, m.user_two_id, m.user_one_id)
     WHERE c.id = ? AND (m.user_one_id = ? OR m.user_two_id = ?) AND m.status = 'active' AND ou.account_status = 'active'
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = m.user_one_id AND b.blocked_user_id = m.user_two_id) OR (b.blocker_id = m.user_two_id AND b.blocked_user_id = m.user_one_id))`,
    [userId, userId, conversationId, userId, userId]);
  if (!r) throw notFound("That conversation");
  return { conversationId: r.id as string, matchId: r.match_id as string, otherId: r.other as string };
}

export async function unmatch(matchId: string, userId: string) {
  const m = await db.one("SELECT m.user_one_id a, m.user_two_id b, c.id cid FROM matches m JOIN conversations c ON c.match_id = m.id WHERE m.id = ? AND (m.user_one_id = ? OR m.user_two_id = ?) AND m.status = 'active'", [matchId, userId, userId]);
  if (!m) throw notFound("That match");
  await db.run("UPDATE matches SET status = 'unmatched', closed_at = NOW(3) WHERE id = ? AND status = 'active'", [matchId]);
  closeConversation(m.cid, [m.a, m.b]);
}

export async function block(userId: string, targetId: string) {
  if (userId === targetId) throw new ApiError(400, "self", "You can't block yourself.");
  const [one, two] = [userId, targetId].sort();
  const m = await tx(async (t) => {
    const found = await t.all("SELECT id FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE", [one, two]);
    if (found.length !== 2) throw notFound("That profile");
    await t.run("INSERT IGNORE INTO blocks (blocker_id, blocked_user_id) VALUES (?,?)", [userId, targetId]);
    await t.run("UPDATE matches SET status = 'blocked', closed_at = NOW(3) WHERE user_one_id = ? AND user_two_id = ? AND status = 'active'", [one, two]);
    return t.one("SELECT c.id cid FROM matches m JOIN conversations c ON c.match_id = m.id WHERE m.user_one_id = ? AND m.user_two_id = ?", [one, two]);
  });
  if (m) closeConversation(m.cid, [one, two]);
}
