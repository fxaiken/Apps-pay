// Servidor do Sumiço GPS. É o árbitro: guarda as posições, tira as "fotografias" do radar,
// valida capturas pela distância real e decide o que cada jogador pode ver.

import { getStore } from "@/lib/sumico/store";
import {
  DEFAULT_GPS_SETTINGS,
  distance,
  GPS,
  GPS_OPTIONS,
  gpsPingIndex,
  gpsPingTime,
  gpsZoneRadius,
  offset,
  type GpsFix,
  type GpsSettings,
  type GpsSyncResponse,
  type LatLng,
  type PlayerStatus,
  type PlayerSummary,
  type Role,
  type SeenPlayer,
} from "./protocol";

interface Meta {
  code: string;
  createdAt: number;
  hostId: string;
  gameId: number;
  startAt: number;
  settings: GpsSettings;
  center: LatLng | null;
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
  lat: number;
  lng: number;
  acc: number;
  posAt: number;
  disguiseGame: number;
  disguisePing: number;
}

/** Valor guardado na fotografia do radar. */
interface Snap {
  lat: number;
  lng: number;
  u: number; // incerteza (m)
  at: number;
}

export class GpsRoomError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const store = () => getStore("sumico-gps");
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const HUNTERS_GONE_MS = 180_000;

const cleanName = (name: unknown) => {
  const n = typeof name === "string" ? name.replace(/\s+/g, " ").trim().slice(0, 16) : "";
  if (!n) throw new GpsRoomError("Escreve o teu nome.");
  return n;
};
const cleanCode = (code: unknown) => (typeof code === "string" ? code.trim().toUpperCase() : "");
const validLatLng = (p: unknown): p is LatLng => {
  const q = p as LatLng | null;
  return !!q && Number.isFinite(q.lat) && Number.isFinite(q.lng) && Math.abs(q.lat) <= 90 && Math.abs(q.lng) <= 180;
};

function newPlayer(name: string, now: number): PlayerRec {
  return {
    id: crypto.randomUUID().slice(0, 8),
    name,
    token: crypto.randomUUID(),
    joinedAt: now,
    lastSeen: now,
    left: false,
    lat: 0,
    lng: 0,
    acc: 999,
    posAt: 0,
    disguiseGame: 0,
    disguisePing: 0,
  };
}

const isOnline = (p: PlayerRec, now: number) => !p.left && now - p.lastSeen < GPS.onlineMs;
const hasPos = (p: PlayerRec) => p.posAt > 0;

async function load(code: string, now: number) {
  const s = store();
  const first = await s.read<Meta, PlayerRec>(code, []);
  if (!first) throw new GpsRoomError("Sala não encontrada. Confirma o código.", 404);
  const { meta } = first;
  if (!meta.gameId) return { meta, players: first.players, caught: {}, snap: {}, pingIdx: 0 };
  const pingIdx = gpsPingIndex((now - meta.startAt) / 1000, meta.settings);
  const caughtKey = `c:${meta.gameId}`;
  const pingKey = `r:${meta.gameId}:${pingIdx}`;
  const full = await s.read<Meta, PlayerRec>(code, pingIdx ? [caughtKey, pingKey] : [caughtKey]);
  if (!full) throw new GpsRoomError("Sala não encontrada.", 404);
  return {
    meta: full.meta,
    players: full.players,
    caught: full.buckets[caughtKey] ?? {},
    snap: full.buckets[pingKey] ?? {},
    pingIdx,
  };
}

function authed(players: Record<string, PlayerRec>, id: unknown, token: unknown) {
  const me = typeof id === "string" ? players[id] : undefined;
  if (!me || me.token !== token) throw new GpsRoomError("Sessão inválida. Entra outra vez na sala.", 401);
  return me;
}

function effectiveHost(meta: Meta, players: Record<string, PlayerRec>, now: number) {
  const host = players[meta.hostId];
  if (host && isOnline(host, now)) return host.id;
  const online = Object.values(players)
    .filter((p) => isOnline(p, now))
    .sort((a, b) => a.joinedAt - b.joinedAt);
  return online[0]?.id ?? meta.hostId;
}

const pick = (v: unknown, options: number[], fallback: number) => (options.includes(Number(v)) ? Number(v) : fallback);

function sanitize(s: Partial<GpsSettings> | undefined): GpsSettings {
  const d = DEFAULT_GPS_SETTINGS;
  const out: GpsSettings = {
    radius: pick(s?.radius, GPS_OPTIONS.radius, d.radius),
    duration: pick(s?.duration, GPS_OPTIONS.duration, d.duration),
    hideTime: pick(s?.hideTime, GPS_OPTIONS.hideTime, d.hideTime),
    pingEvery: pick(s?.pingEvery, GPS_OPTIONS.pingEvery, d.pingEvery),
    hunters: Math.min(3, Math.max(1, Math.round(Number(s?.hunters) || 1))),
  };
  if (out.hideTime >= out.duration) out.hideTime = d.hideTime;
  return out;
}

// ------------------------------------------------------------------ acções

export async function createGpsRoom(rawName: unknown) {
  const name = cleanName(rawName);
  const now = Date.now();
  const player = newPlayer(name, now);
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
    const meta: Meta = {
      code,
      createdAt: now,
      hostId: player.id,
      gameId: 0,
      startAt: 0,
      settings: DEFAULT_GPS_SETTINGS,
      center: null,
      roles: {},
      endedAt: 0,
      winner: null,
    };
    if (await store().createMeta(code, meta)) {
      await store().setPlayer(code, player.id, player);
      return { code, id: player.id, token: player.token };
    }
  }
  throw new GpsRoomError("Não foi possível criar a sala. Tenta outra vez.", 503);
}

export async function joinGpsRoom(rawCode: unknown, rawName: unknown) {
  const code = cleanCode(rawCode);
  const name = cleanName(rawName);
  const now = Date.now();
  const { players } = await load(code, now);
  if (Object.values(players).filter((p) => isOnline(p, now)).length >= GPS.maxPlayers)
    throw new GpsRoomError("A sala está cheia.", 409);
  const player = newPlayer(name, now);
  await store().setPlayer(code, player.id, player);
  return { code, id: player.id, token: player.token };
}

export async function startGpsGame(rawCode: unknown, id: unknown, token: unknown, settings: Partial<GpsSettings>, center: unknown) {
  const code = cleanCode(rawCode);
  const now = Date.now();
  const { meta, players } = await load(code, now);
  const me = authed(players, id, token);
  if (effectiveHost(meta, players, now) !== me.id) throw new GpsRoomError("Só o anfitrião pode começar.", 403);
  if (meta.gameId && !meta.endedAt) throw new GpsRoomError("A partida ainda está a decorrer.", 409);
  if (!validLatLng(center)) throw new GpsRoomError("Sem localização do anfitrião. Liga o GPS e tenta outra vez.");

  const online = Object.values(players).filter((p) => isOnline(p, now) || p.id === me.id);
  if (online.length < 2) throw new GpsRoomError("São precisos pelo menos 2 jogadores.");
  const s = sanitize(settings);
  s.hunters = Math.min(s.hunters, online.length - 1);
  const shuffled = [...online].sort(() => Math.random() - 0.5);
  const roles: Record<string, Role> = {};
  shuffled.forEach((p, i) => (roles[p.id] = i < s.hunters ? "cacador" : "fugitivo"));

  await store().setMeta(code, {
    ...meta,
    hostId: me.id,
    gameId: now,
    startAt: now + 3000,
    settings: s,
    center: { lat: center.lat, lng: center.lng },
    roles,
    endedAt: 0,
    winner: null,
  } satisfies Meta);
}

export async function leaveGpsRoom(rawCode: unknown, id: unknown, token: unknown) {
  const code = cleanCode(rawCode);
  const { players } = await load(code, Date.now());
  const me = authed(players, id, token);
  await store().setPlayer(code, me.id, { ...me, left: true });
}

export async function applyDisguise(rawCode: unknown, id: unknown, token: unknown) {
  const code = cleanCode(rawCode);
  const now = Date.now();
  const { meta, players, caught, pingIdx } = await load(code, now);
  const me = authed(players, id, token);
  if (!meta.gameId || meta.endedAt || meta.roles[me.id] !== "fugitivo" || caught[me.id])
    throw new GpsRoomError("Só um fugitivo em jogo pode usar o disfarce.");
  if (me.disguiseGame === meta.gameId) throw new GpsRoomError("Já usaste o disfarce nesta partida.", 409);
  await store().setPlayer(code, me.id, { ...me, disguiseGame: meta.gameId, disguisePing: pingIdx + 1, lastSeen: now });
}

function catchRange(a: PlayerRec, b: PlayerRec) {
  return Math.min(GPS.catchMax, GPS.catchBase + (Math.min(a.acc, 50) + Math.min(b.acc, 50)) / 2);
}

export async function catchPlayer(rawCode: unknown, id: unknown, token: unknown, target: unknown) {
  const code = cleanCode(rawCode);
  const now = Date.now();
  const { meta, players, caught } = await load(code, now);
  const me = authed(players, id, token);
  const elapsed = (now - meta.startAt) / 1000;
  if (!meta.gameId || meta.endedAt) throw new GpsRoomError("Não há partida a decorrer.");
  if (meta.roles[me.id] !== "cacador" || caught[me.id]) throw new GpsRoomError("Só os caçadores podem apanhar.", 403);
  if (elapsed < meta.settings.hideTime * 60) throw new GpsRoomError("Ainda estás no tempo de espera.");
  const other = typeof target === "string" ? players[target] : undefined;
  if (!other || meta.roles[other.id] !== "fugitivo" || caught[other.id]) throw new GpsRoomError("Esse jogador não pode ser apanhado.");
  if (now - me.posAt > GPS.freshMs || now - other.posAt > GPS.targetFreshMs)
    throw new GpsRoomError("GPS desactualizado. Espera uns segundos e tenta outra vez.", 409);
  const d = distance(me, other);
  if (d > catchRange(me, other)) throw new GpsRoomError(`Ainda estás a ${Math.round(d)} m. Aproxima-te mais.`, 409);
  await store().setOnce(code, `c:${meta.gameId}`, other.id, `${me.id}|${now}`);
}

export async function reportCaught(rawCode: unknown, id: unknown, token: unknown) {
  const code = cleanCode(rawCode);
  const now = Date.now();
  const { meta, players, caught } = await load(code, now);
  const me = authed(players, id, token);
  if (!meta.gameId || meta.endedAt || meta.roles[me.id] !== "fugitivo" || caught[me.id]) return;
  // dá a captura ao caçador mais próximo com GPS recente
  const hunters = Object.values(players).filter((p) => meta.roles[p.id] === "cacador" && hasPos(p));
  hunters.sort((a, b) => distance(a, me) - distance(b, me));
  await store().setOnce(code, `c:${meta.gameId}`, me.id, `${hunters[0]?.id ?? "?"}|${now}`);
}

// ------------------------------------------------------------------ sincronização

export async function gpsSync(rawCode: unknown, id: unknown, token: unknown, fix: GpsFix | undefined): Promise<GpsSyncResponse> {
  const code = cleanCode(rawCode);
  const s = store();
  const now = Date.now();
  const loaded = await load(code, now);
  const { players, caught, snap, pingIdx } = loaded;
  let { meta } = loaded;
  const me = authed(players, id, token);
  const elapsed = (now - meta.startAt) / 1000;
  const settings = meta.settings;
  const roleOf = (pid: string): Role => (meta.gameId ? (meta.roles[pid] ?? "espectador") : "espectador");
  const statusOf = (p: PlayerRec): PlayerStatus =>
    meta.gameId && caught[p.id] ? "apanhado" : isOnline(p, now) ? "vivo" : "desligado";
  const inPlay = (p: PlayerRec) => !caught[p.id] && isOnline(p, now) && hasPos(p);

  // 1. a minha posição
  me.lastSeen = now;
  me.left = false;
  if (fix && validLatLng(fix) && Number.isFinite(fix.acc)) {
    me.lat = fix.lat;
    me.lng = fix.lng;
    me.acc = Math.max(1, Math.min(999, fix.acc));
    me.posAt = Math.min(now, Number(fix.at) || now);
  }
  await s.setPlayer(code, me.id, me);

  const running = meta.gameId > 0 && !meta.endedAt && elapsed >= 0;

  // 2. fotografia do radar actual (escrita uma vez, pelo primeiro a reparar que falta)
  if (running && pingIdx > 0) {
    const pingAt = meta.startAt + gpsPingTime(pingIdx, settings) * 1000;
    for (const p of Object.values(players)) {
      const role = roleOf(p.id);
      if (snap[p.id] || !inPlay(p) || role === "espectador") continue;
      // só fotografa com uma posição de perto do momento do radar
      if (p.posAt < pingAt - 60_000) continue;
      let value: string;
      if (role === "fugitivo" && p.disguiseGame === meta.gameId && p.disguisePing === pingIdx) {
        value = "disfarce";
      } else if (role === "fugitivo") {
        const noisy = offset(p, Math.random() * GPS.pingNoise, Math.random() * Math.PI * 2);
        value = JSON.stringify({ ...noisy, u: GPS.pingNoise + Math.min(p.acc, 50), at: now } satisfies Snap);
      } else {
        value = JSON.stringify({ lat: p.lat, lng: p.lng, u: Math.min(p.acc, 50), at: now } satisfies Snap);
      }
      await s.setOnce(code, `r:${meta.gameId}:${pingIdx}`, p.id, value);
      snap[p.id] ??= value;
    }
  }

  // 3. fim de jogo
  if (running) {
    const inGame = Object.values(players).filter((p) => meta.roles[p.id]);
    const aliveHiders = inGame.filter((p) => meta.roles[p.id] === "fugitivo" && !caught[p.id] && !p.left);
    const huntersHere = inGame.filter((p) => meta.roles[p.id] === "cacador" && !p.left && now - p.lastSeen < HUNTERS_GONE_MS);
    const timeUp = elapsed >= settings.duration * 60;
    if (timeUp || aliveHiders.length === 0 || huntersHere.length === 0) {
      meta = { ...meta, endedAt: now, winner: aliveHiders.length > 0 ? "fugitivos" : "cacadores" };
      await s.setMeta(code, meta);
    }
  }

  const phase = meta.gameId === 0 ? "sala" : meta.endedAt ? "fim" : "jogo";
  const myRole = roleOf(me.id);
  const myStatus = statusOf(me);
  const seesAll = phase !== "jogo" || myRole === "espectador" || myStatus === "apanhado";
  const zoneR = gpsZoneRadius(elapsed, settings);

  // 4. o que eu vejo
  const seen: SeenPlayer[] = [];
  if (meta.gameId) {
    for (const p of Object.values(players)) {
      const role = roleOf(p.id);
      if (p.id === me.id || role === "espectador" || !hasPos(p) || p.left) continue;
      if (caught[p.id] && !seesAll) continue;
      const live: SeenPlayer = {
        id: p.id,
        name: p.name,
        role,
        lat: p.lat,
        lng: p.lng,
        kind: "vivo",
        uncertainty: Math.min(p.acc, 50),
        at: p.posAt,
      };
      if (seesAll || role === myRole) {
        seen.push(live);
        continue;
      }
      const outside = role === "fugitivo" && meta.center && distance(p, meta.center) - Math.min(p.acc, 30) > zoneR;
      if (myRole === "cacador" && outside && elapsed >= settings.hideTime * 60) {
        seen.push({ ...live, outside: true });
        continue;
      }
      const raw = snap[p.id];
      if (raw && raw !== "disfarce") {
        const v = JSON.parse(raw) as Snap;
        seen.push({ id: p.id, name: p.name, role, lat: v.lat, lng: v.lng, kind: "radar", uncertainty: v.u, at: v.at });
      }
    }
  }

  // 5. apanhar / perigo
  const catchable: GpsSyncResponse["catchable"] = [];
  let danger: number | null = null;
  if (phase === "jogo" && myStatus === "vivo" && hasPos(me) && elapsed >= settings.hideTime * 60) {
    for (const p of Object.values(players)) {
      if (p.id === me.id || !inPlay(p) || now - p.posAt > GPS.freshMs) continue;
      const d = distance(me, p);
      if (myRole === "cacador" && roleOf(p.id) === "fugitivo" && d <= catchRange(me, p))
        catchable.push({ id: p.id, name: p.name, dist: Math.round(d) });
      if (myRole === "fugitivo" && roleOf(p.id) === "cacador" && d < GPS.dangerDist)
        danger = Math.min(danger ?? Infinity, Math.ceil(d / 10) * 10);
    }
    catchable.sort((a, b) => a.dist - b.dist);
  }

  // 6. resumo e pontos
  const hostId = effectiveHost(meta, players, now);
  const catches: Record<string, number> = {};
  const caughtAt: Record<string, number> = {};
  for (const [hider, v] of Object.entries(caught)) {
    const [by, at] = v.split("|");
    catches[by] = (catches[by] ?? 0) + 1;
    caughtAt[hider] = Number(at);
  }
  const seekStart = meta.startAt + settings.hideTime * 60_000;
  const endTime = meta.endedAt || now;
  const summary: PlayerSummary[] = Object.values(players)
    .filter((p) => (isOnline(p, now) && !p.left) || (meta.gameId && meta.roles[p.id]))
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .map((p) => {
      const role = roleOf(p.id);
      const survivedMin = Math.max(0, ((caughtAt[p.id] ?? endTime) - seekStart) / 60_000);
      const survived = phase === "fim" && role === "fugitivo" && !caught[p.id];
      return {
        id: p.id,
        name: p.name,
        role,
        status: statusOf(p),
        online: isOnline(p, now) && !p.left,
        isHost: p.id === hostId,
        catches: catches[p.id] ?? 0,
        score:
          role === "cacador"
            ? (catches[p.id] ?? 0) * 100
            : role === "fugitivo"
              ? Math.floor(survivedMin) * 10 + (survived ? 100 : 0)
              : 0,
      };
    });

  return {
    now,
    code,
    phase,
    hostId,
    settings,
    gameId: meta.gameId,
    startAt: meta.startAt,
    center: meta.center,
    players: summary,
    me: {
      id: me.id,
      role: myRole,
      status: myStatus,
      disguiseLeft: myRole === "fugitivo" && me.disguiseGame !== meta.gameId,
      disguisedPing: me.disguiseGame === meta.gameId ? me.disguisePing : 0,
    },
    seen,
    catchable,
    danger,
    ping: pingIdx,
    winner: meta.winner,
  };
}
