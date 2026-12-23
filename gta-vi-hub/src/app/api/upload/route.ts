import { requireUser } from "@/server/auth";
import { handler, json, limit } from "@/server/http";
import { saveImage } from "@/server/uploads";

export const POST = handler(async (req) => {
  const u = await requireUser();
  limit(`up:${u.id}`, 20, 3600_000);
  return json({ name: await saveImage(req) });
});
