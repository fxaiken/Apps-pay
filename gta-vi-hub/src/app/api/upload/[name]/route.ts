import { readFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/server/auth";
import { one, UPLOAD_DIR } from "@/server/db";
import { dataset } from "@/server/dataset";
import { handler, HttpError } from "@/server/http";
import { IMG_RE } from "@/server/uploads";

/** Fotos da comunidade só ficam públicas depois de um moderador as aprovar. */
async function visible(name: string) {
  const { data } = dataset();
  if (data.mapImage?.url === `/api/upload/${name}` || data.entities.some((e) => e.img?.includes(name))) return true;
  if (one("SELECT 1 FROM posts WHERE image=? AND image_ok=1 AND state!='removed'", name)) return true;
  const u = await currentUser();
  return !!u && (u.role !== "user" || !!one("SELECT 1 FROM posts WHERE image=? AND user_id=?", name, u.id));
}
export const GET = handler(async (_req, ctx: { params: Promise<{ name: string }> }) => {
  const { name } = await ctx.params;
  if (!IMG_RE.test(name) || !(await visible(name))) throw new HttpError(404, "not_found");
  const buf = await readFile(path.join(UPLOAD_DIR, name)).catch(() => { throw new HttpError(404, "not_found"); });
  const ext = name.split(".")[1];
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": ext === "jpg" ? "image/jpeg" : `image/${ext}`, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
});
