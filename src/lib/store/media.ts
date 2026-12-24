import "server-only";
import sharp from "sharp";
import { newId } from "./auth";
import { run } from "./db";

const MAX = 4 * 1024 * 1024;

export class BadImage extends Error {}

/** Converte para WebP, limita o tamanho e remove os metadados (incluindo a localização). */
export async function storeImage(file: File, width = 2400): Promise<string> {
  if (file.size > MAX) throw new BadImage("A imagem tem mais de 4 MB.");
  let out;
  try {
    out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 80_000_000 }).rotate().resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new BadImage("O ficheiro não é uma imagem válida.");
  }
  const id = newId(12);
  await run("INSERT INTO media VALUES(?,?,?,?,?,?,?)", [id, file.name.slice(0, 120), "image/webp", new Uint8Array(out.data), out.info.width, out.info.height, new Date().toISOString()]);
  return `/media/${id}`;
}
