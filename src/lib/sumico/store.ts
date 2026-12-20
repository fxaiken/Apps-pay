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
  caught: Record<string, string>;
}

export interface RoomStore {
  createMeta(code: string, meta: unknown): Promise<boolean>;
  setMeta(code: string, meta: unknown): Promise<void>;
  read<M, P>(code: string, gameId: number): Promise<RoomSnapshot<M, P> | null>;
  setPlayer(code: string, id: string, player: unknown): Promise<void>;
  markCaught(code: string, gameId: number, hiderId: string, hunterId: string): Promise<void>;
}

const metaKey = (code: string) => `sumico:${code}`;
const playersKey = (code: string) => `sumico:${code}:p`;
const caughtKey = (code: string, gameId: number) => `sumico:${code}:c:${gameId}`;

// ---------------------------------------------------------------- memória

interface MemRoom {
  meta: string;
  players: Map<string, string>;
  caught: Map<number, Map<string, string>>;
  touched: number;
}

const globalForStore = globalThis as unknown as { sumicoRooms?: Map<string, MemRoom> };
const rooms = (globalForStore.sumicoRooms ??= new Map<string, MemRoom>());

function sweep() {
  const limit = Date.now() - TTL_SECONDS * 1000;
  for (const [code, room] of rooms) if (room.touched < limit) rooms.delete(code);
}

const memoryStore: RoomStore = {
  async createMeta(code, meta) {
    sweep();
    if (rooms.has(code)) return false;
    rooms.set(code, { meta: JSON.stringify(meta), players: new Map(), caught: new Map(), touched: Date.now() });
    return true;
  },
  async setMeta(code, meta) {
    const room = rooms.get(code);
    if (!room) return;
    room.meta = JSON.stringify(meta);
    room.touched = Date.now();
  },
  async read<M, P>(code: string, gameId: number) {
    const room = rooms.get(code);
    if (!room) return null;
    const players: Record<string, P> = {};
    for (const [id, json] of room.players) players[id] = JSON.parse(json) as P;
    return {
      meta: JSON.parse(room.meta) as M,
      players,
      caught: Object.fromEntries(room.caught.get(gameId) ?? []),
    };
  },
  async setPlayer(code, id, player) {
    const room = rooms.get(code);
    if (!room) return;
    room.players.set(id, JSON.stringify(player));
    room.touched = Date.now();
  },
  async markCaught(code, gameId, hiderId, hunterId) {
    const room = rooms.get(code);
    if (!room) return;
    let map = room.caught.get(gameId);
    if (!map) room.caught.set(gameId, (map = new Map()));
    if (!map.has(hiderId)) map.set(hiderId, hunterId);
  },
};

// ---------------------------------------------------------------- Upstash Redis (REST)

type Cmd = (string | number)[];

function redisStore(url: string, token: string): RoomStore {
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
    async read<M, P>(code: string, gameId: number) {
      const [meta, players, caught] = await pipeline([
        ["GET", metaKey(code)],
        ["HGETALL", playersKey(code)],
        ["HGETALL", caughtKey(code, gameId)],
      ]);
      if (typeof meta !== "string") return null;
      const parsed: Record<string, P> = {};
      for (const [id, json] of Object.entries(pairs(players))) parsed[id] = JSON.parse(json) as P;
      return { meta: JSON.parse(meta) as M, players: parsed, caught: pairs(caught) };
    },
    async setPlayer(code, id, player) {
      await pipeline([
        ["HSET", playersKey(code), id, JSON.stringify(player)],
        ["EXPIRE", playersKey(code), TTL_SECONDS],
      ]);
    },
    async markCaught(code, gameId, hiderId, hunterId) {
      await pipeline([
        ["HSETNX", caughtKey(code, gameId), hiderId, hunterId],
        ["EXPIRE", caughtKey(code, gameId), TTL_SECONDS],
      ]);
    },
  };
}

export function getStore(): RoomStore {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? redisStore(url, token) : memoryStore;
}
