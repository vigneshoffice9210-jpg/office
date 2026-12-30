import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { decryptBytes, encryptBytes } from "./crypto";
import { env } from "./env";
import { ApiError } from "./errors";

const file = (key: string) => {
  if (!/^[0-9a-f-]{36}\.bin$/.test(key)) throw new Error("bad storage key");
  return path.join(/*turbopackIgnore: true*/ path.resolve(env.storageDir), "photos", key);
};
/** Decodes and re-encodes the image, which rejects anything that isn't really a picture and strips GPS/EXIF data. */
export async function preparePhoto(input: Buffer): Promise<Buffer> {
  try {
    const img = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" });
    const m = await img.metadata();
    if (!m.format || !["jpeg", "png", "webp"].includes(m.format)) throw new ApiError(400, "bad_image", "Use a JPG, PNG or WebP photo.");
    if ((m.width ?? 0) < 400 || (m.height ?? 0) < 400) throw new ApiError(400, "small_image", "That photo is too small. Use one at least 400 pixels wide and tall.");
    return await img.rotate().resize(1200, 1500, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(400, "bad_image", "That file couldn't be read as a photo. Use a JPG, PNG or WebP.");
  }
}
const MAX_FRAMES = 300;
/** Chat pictures. Same re-encoding as profile photos, but any size is fine and animated files stay animated. */
export async function prepareChatMedia(input: Buffer): Promise<{ data: Buffer; w: number; h: number; type: "photo" | "gif" }> {
  try {
    const m = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
    if (!m.format || !["jpeg", "png", "webp", "gif"].includes(m.format)) throw new ApiError(400, "bad_image", "Use a JPG, PNG, WebP or GIF.");
    const animated = (m.pages ?? 1) > 1;
    if ((m.pages ?? 1) > MAX_FRAMES) throw new ApiError(400, "long_gif", "That GIF is too long. Try a shorter one.");
    const img = sharp(input, { animated, limitInputPixels: 150_000_000, failOn: "error" });
    const { data, info } = await (animated ? img.resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true }).webp({ quality: 70, effort: 2 })
      : img.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 })).toBuffer({ resolveWithObject: true });
    return { data, w: info.width, h: animated ? (info.pageHeight ?? info.height) : info.height, type: animated || m.format === "gif" ? "gif" : "photo" };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(400, "bad_image", "That file couldn't be read as a picture. Use a JPG, PNG, WebP or GIF.");
  }
}
export async function savePhoto(key: string, data: Buffer) {
  await mkdir(path.dirname(file(key)), { recursive: true });
  await writeFile(file(key), encryptBytes(data, `photo:${key}`));
}
export const loadPhoto = async (key: string) => decryptBytes(await readFile(file(key)), `photo:${key}`);
export const deletePhoto = (key: string) => rm(file(key), { force: true });
