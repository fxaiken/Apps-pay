import "server-only";
import { APP_ORIGIN } from "@/server/env";
import type { z } from "zod";

export class HttpError extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
export const json = (x: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(x, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Bloqueia pedidos de escrita vindos de outra origem (CSRF). */
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  const host = APP_ORIGIN ? new URL(APP_ORIGIN).host : req.headers.get("host");
  let ok = false;
  try { ok = !!o && new URL(o).host === host; } catch { ok = false; }
  if (!ok) throw new HttpError(403, "bad_origin");
}

export async function readBytes(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new HttpError(413, "too_large");
  const r = req.body?.getReader();
  if (!r) return new Uint8Array();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await r.cancel(); throw new HttpError(413, "too_large"); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.byteLength; }
  return out;
}
export async function body<S extends z.ZodType>(req: Request, schema: S, max = 64 * 1024): Promise<z.infer<S>> {
  let raw: unknown;
  const bytes = await readBytes(req, max);
  try { raw = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new HttpError(400, "bad_json"); }
  const r = schema.safeParse(raw);
  if (!r.success) throw new HttpError(400, "invalid");
  return r.data;
}

/** Última entrada: é a que o proxy imediatamente à frente acrescenta. */
export const ip = (req: Request) => req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

const hits = new Map<string, { n: number; until: number }>();
export function limit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.until < now) { hits.set(key, { n: 1, until: now + windowMs }); return; }
  if (++h.n > max) throw new HttpError(429, "rate_limited");
}

export function handler<A extends unknown[]>(fn: (req: Request, ...a: A) => Promise<Response>) {
  return async (req: Request, ...a: A): Promise<Response> => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") sameOrigin(req);
      return await fn(req, ...a);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code }, e.status);
      console.error(e);
      return json({ error: "server" }, 500);
    }
  };
}
