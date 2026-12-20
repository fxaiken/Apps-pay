// Armazenamento das salas do Sumiço.
//
// Por omissão fica em memória (serve para `npm run dev`, `next start` e Docker: um só processo).
// Em plataformas serverless (Vercel) cada pedido pode cair numa instância diferente, por isso
// é preciso um Redis partilhado: defina UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN.
//
// Cada jogador só escreve no seu próprio campo e as capturas usam HSETNX, para que pedidos
// simultâneos de jogadores diferentes nunca se apaguem uns aos outros.

const TTL_SECONDS = 60 * 60 * 3;

export interface RoomSnapshot<M, P> {
  meta: M;
  players: Record<string, P>;
  /** Conteúdo dos "baldes" pedidos (mapas campo → valor só-escrita-uma-vez). */
  buckets: Record<string, Record<string, string>>;
}

/**
 * `prefix` separa jogos diferentes (ex.: "sumico" e "sumico-gps").
 * Os baldes guardam valores que só se escrevem uma vez (capturas, fotografias do radar).
 */
export interface RoomStore {
  createMeta(code: string, meta: unknown): Promise<boolean>;
  setMeta(code: string, meta: unknown): Promise<void>;
  read<M, P>(code: string, buckets: string[]): Promise<RoomSnapshot<M, P> | null>;
  setPlayer(code: string, id: string, player: unknown): Promise<void>;
  setOnce(code: string, bucket: string, field: string, value: string): Promise<void>;
}

// ---------------------------------------------------------------- memória

interface MemRoom {
  meta: string;
  players: Map<string, string>;
  buckets: Map<string, Map<string, string>>;
  touched: number;
}

const globalForStore = globalThis as unknown as { sumicoRooms?: Map<string, MemRoom> };
const rooms = (globalForStore.sumicoRooms ??= new Map<string, MemRoom>());

function sweep() {
  const limit = Date.now() - TTL_SECONDS * 1000;
  for (const [code, room] of rooms) if (room.touched < limit) rooms.delete(code);
}

const memoryStore = (prefix: string): RoomStore => ({
  async createMeta(rawCode, meta) {
    sweep();
    const code = `${prefix}:${rawCode}`;
    if (rooms.has(code)) return false;
    rooms.set(code, { meta: JSON.stringify(meta), players: new Map(), buckets: new Map(), touched: Date.now() });
    return true;
  },
  async setMeta(code, meta) {
    const room = rooms.get(`${prefix}:${code}`);
    if (!room) return;
    room.meta = JSON.stringify(meta);
    room.touched = Date.now();
  },
  async read<M, P>(code: string, buckets: string[]) {
    const room = rooms.get(`${prefix}:${code}`);
    if (!room) return null;
    const players: Record<string, P> = {};
    for (const [id, json] of room.players) players[id] = JSON.parse(json) as P;
    return {
      meta: JSON.parse(room.meta) as M,
      players,
      buckets: Object.fromEntries(buckets.map((b) => [b, Object.fromEntries(room.buckets.get(b) ?? [])])),
    };
  },
  async setPlayer(code, id, player) {
    const room = rooms.get(`${prefix}:${code}`);
    if (!room) return;
    room.players.set(id, JSON.stringify(player));
    room.touched = Date.now();
  },
  async setOnce(code, bucket, field, value) {
    const room = rooms.get(`${prefix}:${code}`);
    if (!room) return;
    let map = room.buckets.get(bucket);
    if (!map) room.buckets.set(bucket, (map = new Map()));
    if (!map.has(field)) map.set(field, value);
  },
});

// ---------------------------------------------------------------- Upstash Redis (REST)

type Cmd = (string | number)[];

function redisStore(url: string, token: string, prefix: string): RoomStore {
  const metaKey = (code: string) => `${prefix}:${code}`;
  const playersKey = (code: string) => `${prefix}:${code}:p`;
  const bucketKey = (code: string, bucket: string) => `${prefix}:${code}:b:${bucket}`;

  async function pipeline(cmds: Cmd[]): Promise<unknown[]> {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmds),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Redis respondeu ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    return out.map((r) => {
      if (r.error) throw new Error(r.error);
      return r.result;
    });
  }

  const pairs = (flat: unknown): Record<string, string> => {
    const obj: Record<string, string> = {};
    const arr = Array.isArray(flat) ? (flat as string[]) : [];
    for (let i = 0; i + 1 < arr.length; i += 2) obj[arr[i]] = arr[i + 1];
    return obj;
  };

  return {
    async createMeta(code, meta) {
      const [ok] = await pipeline([["SET", metaKey(code), JSON.stringify(meta), "NX", "EX", TTL_SECONDS]]);
      return ok === "OK";
    },
    async setMeta(code, meta) {
      await pipeline([["SET", metaKey(code), JSON.stringify(meta), "EX", TTL_SECONDS]]);
    },
    async read<M, P>(code: string, buckets: string[]) {
      const [meta, players, ...rest] = await pipeline([
        ["GET", metaKey(code)],
        ["HGETALL", playersKey(code)],
        ...buckets.map((b) => ["HGETALL", bucketKey(code, b)]),
      ]);
      if (typeof meta !== "string") return null;
      const parsed: Record<string, P> = {};
      for (const [id, json] of Object.entries(pairs(players))) parsed[id] = JSON.parse(json) as P;
      return {
        meta: JSON.parse(meta) as M,
        players: parsed,
        buckets: Object.fromEntries(buckets.map((b, i) => [b, pairs(rest[i])])),
      };
    },
    async setPlayer(code, id, player) {
      await pipeline([
        ["HSET", playersKey(code), id, JSON.stringify(player)],
        ["EXPIRE", playersKey(code), TTL_SECONDS],
      ]);
    },
    async setOnce(code, bucket, field, value) {
      await pipeline([
        ["HSETNX", bucketKey(code, bucket), field, value],
        ["EXPIRE", bucketKey(code, bucket), TTL_SECONDS],
      ]);
    },
  };
}

/**
 * Cópia das salas em memória, para a app móvel guardar a sala que o telemóvel do anfitrião
 * está a servir (sobrevive a o Android fechar a app em segundo plano).
 */
export function exportMemoryRooms(): string {
  return JSON.stringify(
    [...rooms].map(([code, r]) => [
      code,
      { meta: r.meta, touched: r.touched, players: [...r.players], buckets: [...r.buckets].map(([k, v]) => [k, [...v]]) },
    ]),
  );
}

export function importMemoryRooms(json: string) {
  const list = JSON.parse(json) as [string, { meta: string; touched: number; players: [string, string][]; buckets: [string, [string, string][]][] }][];
  for (const [code, r] of list) {
    rooms.set(code, {
      meta: r.meta,
      touched: r.touched,
      players: new Map(r.players),
      buckets: new Map(r.buckets.map(([k, v]) => [k, new Map(v)])),
    });
  }
}

export function getStore(prefix = "sumico"): RoomStore {
  // no telemóvel (app móvel) não há `process`: fica sempre em memória
  const env: Record<string, string | undefined> = typeof process === "undefined" ? {} : process.env;
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url && token ? redisStore(url, token, prefix) : memoryStore(prefix);
}
