import type { Preferences } from "./types";

const opts = <T extends string>(...l: [T, string][]) => l.map(([id, label]) => ({ id, label }));
/** Optional profile details. The profile form, the filters, validation and the profile view are all built from this list. */
export const DETAILS = [
  { id: "education", label: "Education", options: opts(["school", "High school"], ["diploma", "Diploma or trade"], ["bachelors", "Bachelor's degree"], ["masters", "Master's degree"], ["doctorate", "Doctorate"]) },
  { id: "children", label: "Children", options: opts(["want", "Want children"], ["open", "Open to children"], ["dont_want", "Don't want children"], ["have", "Have children"], ["unsure", "Not sure yet"]) },
  { id: "smoking", label: "Smoking", options: opts(["never", "Don't smoke"], ["social", "Smoke socially"], ["regular", "Smoke regularly"], ["quitting", "Trying to quit"]) },
  { id: "drinking", label: "Drinking", options: opts(["never", "Don't drink"], ["special", "On special occasions"], ["social", "Drink socially"], ["often", "Drink most weeks"]) },
  { id: "exercise", label: "Exercise", options: opts(["daily", "Every day"], ["often", "Often"], ["sometimes", "Sometimes"], ["rarely", "Almost never"]) },
  { id: "diet", label: "Food", options: opts(["everything", "Eat everything"], ["vegetarian", "Vegetarian"], ["vegan", "Vegan"], ["pescatarian", "Pescatarian"]) },
  { id: "zodiac", label: "Star sign", options: opts(["aries", "Aries"], ["taurus", "Taurus"], ["gemini", "Gemini"], ["cancer", "Cancer"], ["leo", "Leo"], ["virgo", "Virgo"], ["libra", "Libra"], ["scorpio", "Scorpio"], ["sagittarius", "Sagittarius"], ["capricorn", "Capricorn"], ["aquarius", "Aquarius"], ["pisces", "Pisces"]) },
] as const;
export type Details = Partial<Record<string, string>>;

/** The ends of the height slider mean "no limit". Profiles accept a wider range. */
export const HEIGHT = { min: 140, max: 210, lowest: 120, highest: 230 };
export const heightLabel = (cm: number) => { const inches = Math.round(cm / 2.54); return `${cm} cm (${Math.floor(inches / 12)}'${inches % 12}")`; };

export const NO_EXTRAS = { intentions: [], interests: [], languages: [], minHeight: null, maxHeight: null, details: {}, minPhotos: 1, hasBio: false, activeWeek: false, newMembers: false } satisfies Partial<Preferences>;
export const DEFAULT_PREFERENCES: Preferences = { minAge: 23, maxAge: 40, genders: [], scope: "anywhere", countries: [], includeOwnCompany: false, widen: true, ...NO_EXTRAS };

/** How many of the optional filters are on. */
export const extrasOn = (p: Preferences) =>
  [p.intentions.length, p.interests.length, p.languages.length, p.minHeight || p.maxHeight, p.minPhotos > 1, p.hasBio, p.activeWeek, p.newMembers, ...Object.values(p.details).map((v) => v?.length)].filter(Boolean).length;

export interface Filterable { intention: string; interests: string[]; languages: string[]; heightCm: number | null; details: Details; bio: string; photoCount: number; activeDays: number | null; joinedDays: number }
/** Within one filter any choice will do; across filters all must fit. A detail someone left blank doesn't fit a filter on it. */
export function fitsExtras(p: Preferences, o: Filterable): boolean {
  const any = (want: string[], has: string[]) => !want.length || want.some((w) => has.includes(w));
  return any(p.intentions, [o.intention]) && any(p.interests, o.interests) && any(p.languages, o.languages)
    && (!p.minHeight || (o.heightCm !== null && o.heightCm >= p.minHeight)) && (!p.maxHeight || (o.heightCm !== null && o.heightCm <= p.maxHeight))
    && Object.entries(p.details).every(([k, want]) => any(want ?? [], [o.details[k] ?? ""]))
    && o.photoCount >= p.minPhotos && (!p.hasBio || !!o.bio.trim()) && (!p.activeWeek || (o.activeDays !== null && o.activeDays < 7)) && (!p.newMembers || o.joinedDays < 30);
}
