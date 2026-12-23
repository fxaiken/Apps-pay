import { z } from "zod";
import { aiEnabled, ask, type AskEvent, type AskInput } from "@/server/assistant";
import { currentUser } from "@/server/auth";
import { one, run } from "@/server/db";
import { body, handler, HttpError, ip, limit } from "@/server/http";
import { sniff } from "@/server/uploads";
import { isKV, type KV } from "@/lib/store";

export const maxDuration = 300;
const schema = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().min(1).max(8000) })).min(1).max(20).refine((m) => m.at(-1)!.role === "user" && m[0].role === "user"),
  kv: z.custom<KV>(isKV), lang: z.enum(["pt", "en", "es"]), image: z.string().max(5_600_000).optional(),
});

function quota(who: string, max: number) {
  const day = new Date().toISOString().slice(0, 10);
  if ((one<{ n: number }>("SELECT n FROM usage WHERE day=? AND who=?", day, who)?.n ?? 0) >= max) throw new HttpError(429, "daily_limit");
  run("INSERT INTO usage VALUES(?,?,1) ON CONFLICT(day,who) DO UPDATE SET n=n+1", day, who);
}

export const POST = handler(async (req) => {
  if (!aiEnabled()) throw new HttpError(503, "ai_off");
  const user = await currentUser();
  const who = user?.id ?? `ip:${ip(req)}`;
  limit(`ai:${who}`, 8, 60_000);
  const b = await body(req, schema, 7 * 1024 * 1024);
  let image: AskInput["image"];
  if (b.image) {
    const kind = sniff(Buffer.from(b.image.slice(0, 64), "base64"));
    if (!kind) throw new HttpError(415, "bad_image");
    image = { type: ({ png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const)[kind], data: b.image };
  }
  quota("*", Number(process.env.ASSISTANT_DAILY_LIMIT ?? 500));
  quota(who, Number(process.env.ASSISTANT_USER_DAILY_LIMIT ?? 60));
  const ctl = new AbortController();
  req.signal.addEventListener("abort", () => ctl.abort());
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (e: AskEvent) => { if (!ctl.signal.aborted) c.enqueue(enc.encode(JSON.stringify(e) + "\n")); };
      try { for await (const e of ask({ messages: b.messages, kv: b.kv, lang: b.lang, image }, ctl.signal)) send(e); }
      catch (e) { if (!ctl.signal.aborted) { console.error("assistant", e instanceof Error ? e.message : e); send({ t: "error", v: "failed" }); } }
      try { c.close(); } catch { /* cliente saiu */ }
    },
    cancel() { ctl.abort(); },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
});
