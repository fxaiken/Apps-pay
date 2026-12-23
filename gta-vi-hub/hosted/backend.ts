/** Responde aos pedidos /api/* dentro da página: dados em ficheiros, progresso na base privada da conta, IA do próprio utilizador. */
import type { Dataset, Entity, EntityType, Index, Lang } from "@/lib/types";
import { buildIndex } from "@/lib/index-data";
import { derive, isKV, mergeKV, type KV } from "@/lib/store";
import { assistantKit, systemPrompt, TOOL_TEXT } from "@/lib/assistant-kit";

const real = window.fetch.bind(window);
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "Content-Type": "application/json" } });
const wait = <T,>(p: Promise<T> | undefined, ms: number): Promise<T | null> => Promise.race([p ?? Promise.resolve(null), new Promise<null>((r) => setTimeout(() => r(null), ms))]).catch(() => null);
const caps = { db: window.claude?.use("db"), user: window.claude?.use("user"), sample: window.claude?.use("sample") };

let ix: Index | null = null;
async function data(): Promise<Dataset> {
  if (ix) return ix.data;
  const [meta, entities] = await Promise.all(["meta.json", "entities.json"].map(async (f) => { const r = await real(f); if (!r.ok) throw new Error(f); return (await r.json()) as unknown; }));
  ix = buildIndex({ ...(meta as Omit<Dataset, "entities">), entities: entities as Entity[] });
  return ix.data;
}

async function status() {
  const [db, user, sample] = await Promise.all([wait(caps.db, 15000), wait(caps.user, 15000), wait(caps.sample, 15000)]);
  const id = db && user ? await wait(user.id(), 10000) : null;
  return { user: id ? { id, name: "", email: "", role: "user" } : null, ai: !!sample, adminSetup: false };
}

/** Várias fichas pequenas em vez de uma grande; só se grava a que mudou. */
const SHARDS = 8;
const shard = (k: string) => { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return Math.abs(h) % SHARDS; };
async function profile(body: string) {
  const db = await caps.db, user = await caps.user;
  if (!db || !user) return json({ error: "offline" }, 503);
  const id = await user.id(); let mine = (JSON.parse(body) as { kv: KV }).kv;
  // Junta tudo o que há neste dispositivo: se dois gravarem ao mesmo tempo, a sincronização seguinte repõe o que faltar.
  try { const all: unknown = JSON.parse(localStorage.getItem("hub.kv") ?? "{}"); if (isKV(all)) mine = mergeKV(mine, all); } catch { /* só o recebido */ }
  let out: KV = {};
  await Promise.all(Array.from({ length: SHARDS }, async (_, n) => {
    const doc = db.doc(`data/users/${id}/kv${n}`); const s = await doc.get();
    if (s.metadata?.fromCache) throw new Error("sem ligação à base de dados");
    const raw = s.exists ? (JSON.parse(String(s.data()?.json ?? "{}")) as unknown) : {}; const old: KV = isKV(raw) ? raw : {};
    const part = mergeKV(old, Object.fromEntries(Object.entries(mine).filter(([k]) => shard(k) === n)) as KV);
    if (Object.keys(part).some((k) => part[k] !== old[k])) await doc.set({ json: JSON.stringify(part) });
    out = { ...out, ...part };
  }));
  return json({ kv: out });
}

interface Ask { messages: { role: "user" | "assistant"; text: string }[]; kv: KV; lang: Lang; image?: string }
async function assistant(body: string, signal?: AbortSignal | null) {
  const sample = await caps.sample; if (!sample) return json({ error: "ai_off" }, 503);
  await data(); const x = ix!; const q = JSON.parse(body) as Ask; const kit = assistantKit(derive(q.kv), x, q.lang);
  const images = q.image && (await sample.limits()).images ? [new Blob([Uint8Array.from(atob(q.image), (c) => c.charCodeAt(0))], { type: "image/jpeg" })] : undefined;
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      let open = true; const send = (e: object) => { if (open) try { c.enqueue(enc.encode(JSON.stringify(e) + "\n")); } catch { open = false; } };
      const tool = (name: keyof typeof TOOL_TEXT, inputSchema: object, run: (i: Record<string, unknown>) => unknown): HubTool => ({ name, description: TOOL_TEXT[name], inputSchema, execute: (i) => { send({ t: "tool", v: name }); return run(i); } });
      const str = { type: "string" };
      try {
        const last = q.messages[q.messages.length - 1];
        const note = q.image && !images ? "\n(The player attached a photo, but photos cannot be read here. Say so.)" : "";
        const r = await sample([...q.messages.slice(0, -1).map((m) => ({ role: m.role, content: m.text })), { role: "user", content: `${systemPrompt(false)}\n\n<player_state>${JSON.stringify(kit.state)}</player_state>${note}\n\n${last.text}` }], {
          cache: false, signal: signal ?? undefined, images, onText: ({ text }) => send({ t: "set", v: text }),
          tools: [
            tool("search_database", { type: "object", properties: { query: str, type: { type: "string", enum: ["mission", "operation", "place", "vehicle", "item", "character", "secret", "trophy", "activity", "guide"] } }, required: ["query"] }, (i) => kit.search(String(i.query ?? "").slice(0, 120), typeof i.type === "string" ? (i.type as EntityType) : undefined)),
            tool("get_entity", { type: "object", properties: { id: str }, required: ["id"] }, (i) => kit.entity(String(i.id))),
            tool("plan_money", { type: "object", properties: { target: { type: "number" }, without_story: { type: "boolean" } }, required: ["target"] }, (i) => kit.plan(Number(i.target) || 0, i.without_story === true)),
          ],
        });
        send({ t: "set", v: r.text });
        send(r.truncated ? { t: "error", v: "incomplete" } : { t: "done", refs: [...new Set([...r.text.matchAll(/\[\[([a-z0-9-]+)\]\]/g)].map((m) => m[1]))].filter((k) => x.byId.has(k)) });
      } catch (e) { console.warn("assistente", (e as { code?: string }).code ?? e); send({ t: "error", v: "failed" }); }
      if (open) try { c.close(); } catch { /* já fechado */ }
    },
  });
  return new Response(stream);
}

window.fetch = async (input, init) => {
  const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!u.startsWith("/api/")) return real(input, init);
  const body = typeof init?.body === "string" ? init.body : "{}";
  if (u === "/api/data") return json(await data());
  if (u === "/api/status") return json(await status());
  if (u === "/api/profile") return profile(body);
  if (u === "/api/assistant") return assistant(body, init?.signal);
  return json({ error: "not_found" }, 404);
};
