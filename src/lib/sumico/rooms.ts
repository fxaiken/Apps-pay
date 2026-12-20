// Lógica das salas multijogador. O servidor é a autoridade sobre quem vê quem e quem foi
// apanhado: cada jogador só recebe as posições que as regras lhe permitem ver.

import { canSee, createCity, type City, type Vec } from "@/components/sumico/engine";
import { getStore } from "./store";
import {
  DEFAULT_SETTINGS,
  DURATIONS,
  MP,
  PING_OPTIONS,
  pingIndex,
  type MyState,
  type PlayerStatus,
  type PlayerSummary,
  type Role,
  type RoomSettings,
  type SeenActor,
  type SyncResponse,
} from "./protocol";

interface Meta {
  code: string;
  createdAt: number;
  hostId: string;
  seed: number;
  gameId: number; // 0 enquanto ninguém começou
  startAt: number;
  settings: RoomSettings;
  roles: Record<string, Role>;
  endedAt: number;
  winner: "cacadores" | "fugitivos" | null;
}

interface PlayerRec {
  id: string;
  name: string;
  token: string;
  joinedAt: number;
  lastSeen: number;
  left: boolean;
  game: number;
  x: number;
  y: number;
  hidden: boolean;
  disguised: boolean;
  energyOut: boolean;
  coins: number;
  ping: { idx: number; x: number; y: number } | null;
}

export class RoomError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const cities = new Map<number, ReturnType<typeof createCity>>();

function city(seed: number) {
  let c = cities.get(seed);
  if (!c) {
    if (cities.size > 200) cities.clear();
    c = createCity(seed);
    cities.set(seed, c);
  }
  return c;
}

const cleanName = (name: unknown) => {
  const n = typeof name === "string" ? name.replace(/\s+/g, " ").trim().slice(0, 16) : "";
  if (!n) throw new RoomError("Escreve o teu nome.");
  return n;
};
const cleanCode = (code: unknown) => (typeof code === "string" ? code.trim().toUpperCase() : "");

function newPlayer(name: string, now: number): PlayerRec {
  return {
    id: crypto.randomUUID().slice(0, 8),
    name,
    token: crypto.randomUUID(),
    joinedAt: now,
    lastSeen: now,
    left: false,
    game: 0,
    x: 0,
    y: 0,
    hidden: false,
    disguised: false,
    energyOut: false,
    coins: 0,
    ping: null,
  };
}

export async function createRoom(rawName: unknown) {
  const name = cleanName(rawName);
  const store = getStore();
  const now = Date.now();
  const player = newPlayer(name, now);
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
    const meta: Meta = {
      code,
      createdAt: now,
      hostId: player.id,
      seed: Math.floor(Math.random() * 2 ** 31),
      gameId: 0,
      startAt: 0,
      settings: DEFAULT_SETTINGS,
      roles: {},
      endedAt: 0,
      winner: null,
    };
    if (await store.createMeta(code, meta)) {
      await store.setPlayer(code, player.id, player);
      return { code, id: player.id, token: player.token };
    }
  }
  throw new RoomError("Não foi possível criar a sala. Tenta outra vez.", 503);
}

async function load(code: string) {
  const store = getStore();
  // primeiro lemos a meta para saber o jogo actual; as capturas são por jogo
  const first = await store.read<Meta, PlayerRec>(code, []);
  if (!first) throw new RoomError("Sala não encontrada. Confirma o código.", 404);
  if (first.meta.gameId === 0) return { ...first, caught: {} as Record<string, string> };
  const snap = await store.read<Meta, PlayerRec>(code, [`c:${first.meta.gameId}`]);
  if (!snap) throw new RoomError("Sala não encontrada.", 404);
  return { ...snap, caught: snap.buckets[`c:${first.meta.gameId}`] ?? {} };
}

export async function joinRoom(rawCode: unknown, rawName: unknown) {
  const code = cleanCode(rawCode);
  const name = cleanName(rawName);
  const { players } = await load(code);
  const now = Date.now();
  const active = Object.values(players).filter((p) => !p.left && now - p.lastSeen < MP.onlineMs);
  if (active.length >= MP.maxPlayers) throw new RoomError("A sala está cheia.", 409);
  const player = newPlayer(name, now);
  await getStore().setPlayer(code, player.id, player);
  return { code, id: player.id, token: player.token };
}

function authed(players: Record<string, PlayerRec>, id: unknown, token: unknown) {
  const me = typeof id === "string" ? players[id] : undefined;
  if (!me || me.token !== token) throw new RoomError("Sessão inválida. Entra outra vez na sala.", 401);
  return me;
}

const isOnline = (p: PlayerRec, now: number) => !p.left && now - p.lastSeen < MP.onlineMs;

function effectiveHost(meta: Meta, players: Record<string, PlayerRec>, now: number) {
  const host = players[meta.hostId];
  if (host && isOnline(host, now)) return host.id;
  const online = Object.values(players)
    .filter((p) => isOnline(p, now))
    .sort((a, b) => a.joinedAt - b.joinedAt);
  return online[0]?.id ?? meta.hostId;
}

function sanitizeSettings(s: Partial<RoomSettings> | undefined): RoomSettings {
  return {
    duration: DURATIONS.includes(Number(s?.duration)) ? Number(s?.duration) : DEFAULT_SETTINGS.duration,
    pingEvery: PING_OPTIONS.includes(Number(s?.pingEvery)) ? Number(s?.pingEvery) : DEFAULT_SETTINGS.pingEvery,
    hunters: Math.min(3, Math.max(1, Math.round(Number(s?.hunters) || 1))),
  };
}

export async function startGame(rawCode: unknown, id: unknown, token: unknown, settings: Partial<RoomSettings>) {
  const code = cleanCode(rawCode);
  const { meta, players } = await load(code);
  const me = authed(players, id, token);
  const now = Date.now();
  if (effectiveHost(meta, players, now) !== me.id) throw new RoomError("Só o anfitrião pode começar.", 403);
  if (meta.gameId && !meta.endedAt && now < meta.startAt + meta.settings.duration * 1000)
    throw new RoomError("A partida ainda está a decorrer.", 409);

  const online = Object.values(players).filter((p) => isOnline(p, now) || p.id === me.id);
  if (online.length < 2) throw new RoomError("São precisos pelo menos 2 jogadores.");
  const s = sanitizeSettings(settings);
  s.hunters = Math.min(s.hunters, online.length - 1);

  const shuffled = [...online].sort(() => Math.random() - 0.5);
  const roles: Record<string, Role> = {};
  shuffled.forEach((p, i) => (roles[p.id] = i < s.hunters ? "cacador" : "fugitivo"));

  const next: Meta = {
    ...meta,
    hostId: me.id,
    seed: Math.floor(Math.random() * 2 ** 31),
    gameId: now,
    startAt: now + 1500, // pequena margem para todos receberem o início
    settings: s,
    roles,
    endedAt: 0,
    winner: null,
  };
  await getStore().setMeta(code, next);
}

export async function leaveRoom(rawCode: unknown, id: unknown, token: unknown) {
  const code = cleanCode(rawCode);
  const { players } = await load(code);
  const me = authed(players, id, token);
  await getStore().setPlayer(code, me.id, { ...me, left: true });
}

function statusOf(meta: Meta, p: PlayerRec, caught: Record<string, string>, now: number): PlayerStatus {
  if (caught[p.id]) return "apanhado";
  if (p.game === meta.gameId && p.energyOut) return "sem-energia";
  if (!isOnline(p, now)) return "desligado";
  return "vivo";
}

/** Posição de um jogador neste jogo (antes do primeiro envio, está no ponto de partida). */
function posOf(meta: Meta, p: PlayerRec): Vec {
  if (p.game === meta.gameId) return { x: p.x, y: p.y };
  const c = city(meta.seed).zoneCenter;
  return { x: c.x, y: c.y };
}

export async function sync(rawCode: unknown, id: unknown, token: unknown, state: MyState | undefined): Promise<SyncResponse> {
  const code = cleanCode(rawCode);
  const store = getStore();
  const snap = await load(code);
  const { players, caught } = snap;
  let { meta } = snap;
  const me = authed(players, id, token);
  const now = Date.now();
  const c = city(meta.seed);
  const elapsed = now - meta.startAt;
  const running = meta.gameId > 0 && !meta.endedAt && elapsed < meta.settings.duration * 1000;
  const myRole: Role = meta.gameId ? (meta.roles[me.id] ?? "espectador") : "espectador";

  // 1. guardar o meu estado
  me.lastSeen = now;
  me.left = false;
  if (state && meta.gameId && state.game === meta.gameId && running && elapsed >= 0) {
    if (me.game !== meta.gameId) {
      me.ping = null;
      me.energyOut = false;
      me.coins = 0;
    }
    me.game = meta.gameId;
    if (Number.isFinite(state.x) && Number.isFinite(state.y)) {
      me.x = Math.max(0, Math.min(1400, state.x));
      me.y = Math.max(0, Math.min(1400, state.y));
    }
    me.hidden = Boolean(state.hidden);
    me.disguised = Boolean(state.disguised);
    me.energyOut = me.energyOut || Boolean(state.energyOut);
    me.coins = Math.max(0, Math.min(500, Math.floor(Number(state.coins) || 0)));

    // radar: regista a posição aproximada no momento do radar (excepto disfarçado)
    const idx = pingIndex(elapsed, meta.settings.pingEvery);
    if (myRole === "fugitivo" && idx > 0 && me.ping?.idx !== idx) {
      me.ping = me.disguised
        ? { idx, x: -1, y: -1 }
        : { idx, x: me.x + (Math.random() - 0.5) * 80, y: me.y + (Math.random() - 0.5) * 80 };
    }
  }
  await store.setPlayer(code, me.id, me);

  // 2. capturas (só depois da vantagem inicial)
  if (running && elapsed > MP.headStart * 1000 && statusOf(meta, me, caught, now) === "vivo") {
    for (const other of Object.values(players)) {
      if (other.id === me.id || statusOf(meta, other, caught, now) !== "vivo" || other.game !== meta.gameId) continue;
      const oRole = meta.roles[other.id];
      const pair =
        myRole === "cacador" && oRole === "fugitivo"
          ? { hider: other, hunter: me }
          : myRole === "fugitivo" && oRole === "cacador"
            ? { hider: me, hunter: other }
            : null;
      if (!pair) continue;
      if (Math.hypot(pair.hider.x - pair.hunter.x, pair.hider.y - pair.hunter.y) < MP.catchDist) {
        await store.setOnce(code, `c:${meta.gameId}`, pair.hider.id, pair.hunter.id);
        caught[pair.hider.id] ??= pair.hunter.id;
      }
    }
  }

  // 3. fim de jogo
  if (meta.gameId && !meta.endedAt && elapsed >= 0) {
    const inGame = Object.values(players).filter((p) => meta.roles[p.id]);
    const aliveHiders = inGame.filter((p) => meta.roles[p.id] === "fugitivo" && statusOf(meta, p, caught, now) === "vivo");
    const onlineHunters = inGame.filter((p) => meta.roles[p.id] === "cacador" && isOnline(p, now));
    const timeUp = elapsed >= meta.settings.duration * 1000;
    if (timeUp || aliveHiders.length === 0 || onlineHunters.length === 0) {
      meta = { ...meta, endedAt: now, winner: aliveHiders.length > 0 ? "fugitivos" : "cacadores" };
      await store.setMeta(code, meta);
    }
  }

  const phase = meta.gameId === 0 ? "sala" : meta.endedAt ? "fim" : "jogo";
  const hostId = effectiveHost(meta, players, now);
  const myStatus = meta.gameId ? statusOf(meta, me, caught, now) : "vivo";

  // 4. o que eu posso ver
  const seen: SeenActor[] = [];
  const myPos = posOf(meta, me);
  const seesAll = phase !== "jogo" || myRole === "espectador" || myStatus !== "vivo";
  const idx = meta.gameId ? pingIndex(elapsed, meta.settings.pingEvery) : 0;
  if (meta.gameId) {
    for (const other of Object.values(players)) {
      const role = meta.roles[other.id];
      if (other.id === me.id || !role || !isOnline(other, now)) continue;
      if (statusOf(meta, other, caught, now) !== "vivo" && !seesAll) continue;
      const pos = posOf(meta, other);
      const actor = { id: other.id, name: other.name, role, ...pos };
      if (seesAll || role === myRole) {
        seen.push({ ...actor, kind: "vivo" });
      } else if (myRole === "cacador") {
        if (canSee(c as City, myPos, pos, MP.vision, other.hidden, other.disguised)) seen.push({ ...actor, kind: "vivo" });
        else if (other.ping && other.ping.idx === idx && other.ping.x >= 0)
          seen.push({ ...actor, x: other.ping.x, y: other.ping.y, kind: "radar" });
      } else if (canSee(c as City, myPos, pos, MP.vision, false, false)) {
        seen.push({ ...actor, kind: "vivo" });
      }
    }
  }

  // 5. resumo dos jogadores
  const catches: Record<string, number> = {};
  for (const hunter of Object.values(caught)) catches[hunter] = (catches[hunter] ?? 0) + 1;
  const summary: PlayerSummary[] = Object.values(players)
    .filter((p) => isOnline(p, now) || (meta.gameId && meta.roles[p.id]))
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => {
      const role: Role = meta.gameId ? (meta.roles[p.id] ?? "espectador") : "espectador";
      const status = meta.gameId ? statusOf(meta, p, caught, now) : isOnline(p, now) ? "vivo" : "desligado";
      const coins = p.game === meta.gameId ? p.coins : 0;
      const survived = phase === "fim" && role === "fugitivo" && status !== "apanhado" && status !== "sem-energia";
      return {
        id: p.id,
        name: p.name,
        role,
        status,
        online: isOnline(p, now),
        catches: catches[p.id] ?? 0,
        score: role === "cacador" ? (catches[p.id] ?? 0) * 50 : role === "fugitivo" ? coins * 10 + (survived ? 100 : 0) : 0,
        isHost: p.id === hostId,
      };
    });

  return {
    now,
    code,
    phase,
    hostId,
    settings: meta.settings,
    seed: meta.seed,
    gameId: meta.gameId,
    startAt: meta.startAt,
    players: summary,
    me: { id: me.id, role: myRole, status: myStatus },
    seen,
    winner: meta.winner,
  };
}
