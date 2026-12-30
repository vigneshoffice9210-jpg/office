export const GENDERS = [
  { id: "woman", label: "Woman" }, { id: "man", label: "Man" },
  { id: "nonbinary", label: "Non-binary" }, { id: "other", label: "Another identity" },
] as const;
export const INTENTIONS = [
  { id: "long_term", label: "A long-term relationship" }, { id: "open", label: "Open to seeing where it goes" },
  { id: "casual", label: "Something casual" }, { id: "unsure", label: "Still working it out" },
] as const;
export const INTERESTS = ["Coffee", "Cooking", "Running", "Yoga", "Gym", "Football", "Cricket", "Hiking", "Travel", "Photography",
  "Live music", "Films", "Theatre", "Reading", "Writing", "Gaming", "Board games", "Dancing", "Art", "Design",
  "Startups", "Volunteering", "Dogs", "Cats", "Gardening", "Food markets", "Podcasts", "Cycling", "Swimming", "Languages"] as const;
export const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Bengali", "Marathi", "Gujarati", "Punjabi",
  "Spanish", "French", "German", "Portuguese", "Italian", "Dutch", "Arabic", "Mandarin", "Japanese", "Korean", "Russian"] as const;
export const COUNTRY_CODES = ["AE","AR","AT","AU","BD","BE","BR","CA","CH","CL","CN","CO","CZ","DE","DK","EG","ES","FI","FR","GB","GR","HK","HU","ID","IE","IL","IN","IT","JP","KE","KR","LK","MX","MY","NG","NL","NO","NP","NZ","PH","PK","PL","PT","QA","RO","SA","SE","SG","TH","TR","TW","UA","US","VN","ZA"] as const;
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => { try { return regionNames.of(code) ?? code; } catch { return code; } };
export const REPORT_REASONS = [
  { id: "harassment", label: "Harassment or threats" }, { id: "fake_profile", label: "Fake profile or impersonation" },
  { id: "scam", label: "Scam or asking for money" }, { id: "inappropriate_content", label: "Inappropriate photos or messages" },
  { id: "underage", label: "Seems to be under 18" }, { id: "other", label: "Something else" },
] as const;
export const POLICY_VERSION = "2026-12";
export const MAX_PHOTOS = 6;
export const labelOf = (list: readonly { id: string; label: string }[], id?: string | null) => list.find((x) => x.id === id)?.label ?? "";
