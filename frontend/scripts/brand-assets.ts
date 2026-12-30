import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { markSvg } from "../src/lib/mark";
/** Regenerates the logo file and app icons from the mark's source drawing. */
async function main() {
  writeFileSync("public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 98 84">${markSvg()}</svg>`);
  writeFileSync("src/app/icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -12 98 98">${markSvg()}</svg>`);
  // Phones fill transparent icons with black, so this one gets a white background.
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -27 128 128"><path fill="#fff" d="M-20-27h128v128H-20z"/>${markSvg()}</svg>`;
  await sharp(Buffer.from(tile), { density: 300 }).resize(180, 180).png().toFile("src/app/apple-icon.png");
}
main();
