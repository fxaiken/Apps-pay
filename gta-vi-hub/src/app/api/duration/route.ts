import { z } from "zod";
import { requireUser } from "@/server/auth";
import { all, run } from "@/server/db";
import { dataset } from "@/server/dataset";
import { body, handler, HttpError, json, limit } from "@/server/http";

export const dynamic = "force-dynamic";
/** Mediana da comunidade, só a partir de 3 jogadores. */
export const GET = handler(async (req) => {
  const id = new URL(req.url).searchParams.get("m") ?? "";
  const ms = all<{ ms: number }>("SELECT ms FROM durations WHERE mission=? ORDER BY ms", id).map((x) => x.ms);
  return json({ n: ms.length, median: ms.length >= 3 ? ms[Math.floor(ms.length / 2)] : null });
});
export const POST = handler(async (req) => {
  const u = await requireUser();
  limit(`dur:${u.id}`, 30, 60_000);
  const b = await body(req, z.object({ mission: z.string().max(80), ms: z.number().int().min(60_000).max(4 * 3600_000) }));
  if (dataset().ix.byId.get(b.mission)?.type !== "mission") throw new HttpError(404, "not_found");
  run("INSERT INTO durations VALUES(?,?,?) ON CONFLICT(mission,user_id) DO UPDATE SET ms=excluded.ms", b.mission, u.id, b.ms);
  return json({ ok: true });
});
