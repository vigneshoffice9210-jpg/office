import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import type { Upload } from "./api";

/** Shrinks big photos and turns iPhone HEIC files into JPEG. GIF and WebP are left alone because they may be animated. */
export async function lighter(uri: string, w: number, h: number, type = ""): Promise<Upload> {
  if (/gif|webp/.test(type)) return { uri, type, name: type.endsWith("gif") ? "photo.gif" : "photo.webp" };
  const big = Math.max(w, h) > 2000, work = ImageManipulator.manipulate(uri);
  if (big) work.resize(w >= h ? { width: 2000 } : { height: 2000 });
  const out = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: .88 });
  return { uri: out.uri, type: "image/jpeg", name: "photo.jpg" };
}
/** Opens the phone's photo picker. It shows the app only what the person chooses, so no photo permission is needed. */
export async function pickPhotos(limit: number): Promise<Upload[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: limit > 1, selectionLimit: limit, orderedSelection: true, quality: 1, exif: false });
  return r.canceled ? [] : Promise.all(r.assets.slice(0, limit).map((a) => lighter(a.uri, a.width, a.height, a.mimeType)));
}
