import "server-only";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./db";
import { HttpError, readBytes } from "./http";

export const MAX_IMAGE = 4 * 1024 * 1024;
export const IMG_RE = /^[a-f0-9]{32}\.(png|jpg|webp)$/;
export function sniff(b: Uint8Array): "png" | "jpg" | "webp" | null {
  const s = (i: number, ...x: number[]) => x.every((v, k) => b[i + k] === v);
  if (s(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (s(0, 0xff, 0xd8, 0xff)) return "jpg";
  if (s(0, 0x52, 0x49, 0x46, 0x46) && s(8, 0x57, 0x45, 0x42, 0x50)) return "webp";
  return null;
}
export async function saveImage(req: Request): Promise<string> {
  const b = await readBytes(req, MAX_IMAGE);
  const ext = sniff(b);
  if (!ext) throw new HttpError(415, "bad_image");
  const name = `${createHash("sha256").update(b).digest("hex").slice(0, 32)}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), b);
  return name;
}
