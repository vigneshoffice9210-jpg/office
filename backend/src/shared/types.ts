export interface ProfileCard {
  id: string; displayName: string; age: number; gender: string; bio: string; profession: string; designation: string;
  city: string; country: string; languages: string[]; interests: string[]; sharedInterests: string[]; intention: string;
  photos: string[]; isDemo: boolean; more: { label: string; value: string }[];
  /** Set when this person was only shown because everyone who fits the filters has been seen. */
  outside?: boolean;
}
export interface ChatMessage {
  id: string; conversationId: string; mine: boolean; type: "text" | "call" | "photo" | "gif" | "voice"; text: string;
  call?: { kind: "audio" | "video"; status: string; seconds: number }; media?: { src: string; w: number; h: number };
  voice?: { src: string; seconds: number; peaks: number[] };
  reply?: { id: string; mine: boolean; text: string } | null; reactions: { emoji: string; mine: boolean }[];
  sentAt: string; readAt: string | null;
}
export interface ChatSummary {
  id: string; matchId: string; person: { id: string; displayName: string; photo: string | null };
  last: { text: string; mine: boolean; at: string } | null; unread: number; online: boolean; matchedAt: string;
}
export interface Preferences {
  minAge: number; maxAge: number; genders: string[]; scope: "anywhere" | "country" | "city" | "choose"; countries: string[]; includeOwnCompany: boolean;
  intentions: string[]; interests: string[]; languages: string[]; minHeight: number | null; maxHeight: number | null; details: Partial<Record<string, string[]>>;
  minPhotos: number; hasBio: boolean; activeWeek: boolean; newMembers: boolean; widen: boolean;
}
export interface Me {
  id: string; email: string; onboarding: "profile" | "preferences" | "done";
  moderation: "incomplete" | "pending" | "approved" | "rejected"; moderationNote: string | null; hidden: boolean;
  displayName: string; photo: string | null;
}
