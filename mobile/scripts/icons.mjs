/** Makes the app icons from the website's logo, so there is only one drawing of it. Run: node scripts/icons.mjs */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire(new URL("../../package.json", import.meta.url))("sharp");
const logo = readFileSync(new URL("../../frontend/public/logo.svg", import.meta.url));
const at = (f) => new URL(`../assets/${f}`, import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1");
const make = async (file, size, share, background) => {
  const w = Math.round(size * share), art = await sharp(logo, { density: 1200 }).resize({ width: w }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: art }]).png().toFile(decodeURIComponent(at(file)));
};
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
await Promise.all([make("icon.png", 1024, .66, "#ffffff"), make("icon-android.png", 1024, .5, clear), make("splash.png", 560, .96, clear)]);
