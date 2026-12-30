/** The built-in GIFs, stored in public/stickers. Words are what the search box matches. */
export const STICKERS = [
  ["hi", "Hi", "hello hey wave"], ["haha", "Haha", "laugh lol funny"], ["yes", "Yes", "ok sure agree"], ["nope", "Nope", "no never"], ["wow", "Wow", "omg surprised"], ["aww", "Aww", "love cute heart sweet"],
  ["miss-you", "Miss you", "love heart thinking"], ["congrats", "Congrats", "party well done celebrate"], ["good-night", "Good night", "sleep bed tired"], ["good-morning", "Good morning", "sun wake"], ["coffee", "Coffee", "tea date drink"], ["on-my-way", "On my way", "coming run late"],
] as const;
export const isSticker = (id: string) => STICKERS.some((s) => s[0] === id);
