// Sumiço GPS — esconde-esconde no mundo real.
// Tipos partilhados pelo servidor (Next.js) e pela app móvel (mobile/). Sem imports: a app
// importa este ficheiro directamente.

export type Role = "cacador" | "fugitivo" | "espectador";
export type PlayerStatus = "vivo" | "apanhado" | "desligado";
export type Phase = "sala" | "jogo" | "fim";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GpsSettings {
  radius: number; // metros — raio inicial da zona
  duration: number; // minutos
  hideTime: number; // minutos em que os caçadores esperam
  pingEvery: number; // minutos entre radares
  hunters: number;
}

export const DEFAULT_GPS_SETTINGS: GpsSettings = { radius: 500, duration: 30, hideTime: 3, pingEvery: 2, hunters: 1 };
export const GPS_OPTIONS = {
  radius: [250, 500, 1000, 2000],
  duration: [15, 30, 45, 60],
  hideTime: [1, 3, 5, 10],
  pingEvery: [1, 2, 3, 5],
};

export const GPS = {
  /** Sem notícias há mais do que isto → desligado (telemóveis em segundo plano atrasam). */
  onlineMs: 90_000,
  /** Distância máxima para apanhar (somada à imprecisão do GPS, até ao limite). */
  catchBase: 25,
  catchMax: 60,
  /** Posições mais velhas do que isto não servem para apanhar. */
  freshMs: 30_000,
  /**
   * O alvo pode ter uma posição mais velha: quem está parado (escondido, telemóvel no bolso) quase não
   * gera actualizações do GPS, mas a última posição continua certa.
   */
  targetFreshMs: 90_000,
  /** Margem de erro do radar (metros). */
  pingNoise: 60,
  /** Raio final da zona em fracção do inicial. */
  zoneMinFactor: 0.3,
  /** Aviso de proximidade para os fugitivos. */
  dangerDist: 100,
  syncMs: 2500,
  maxPlayers: 12,
};

export interface PlayerSummary {
  id: string;
  name: string;
  role: Role;
  status: PlayerStatus;
  online: boolean;
  isHost: boolean;
  catches: number;
  score: number;
}

export interface SeenPlayer {
  id: string;
  name: string;
  role: Role;
  lat: number;
  lng: number;
  /** "vivo": posição actual; "radar": fotografia do último radar (aproximada para fugitivos). */
  kind: "vivo" | "radar";
  /** Raio de incerteza a desenhar (metros). */
  uncertainty: number;
  /** Fugitivo fora da zona: fica visível em tempo real. */
  outside?: boolean;
  at: number;
}

export interface GpsSyncResponse {
  now: number;
  code: string;
  phase: Phase;
  hostId: string;
  settings: GpsSettings;
  gameId: number;
  startAt: number;
  center: LatLng | null;
  players: PlayerSummary[];
  me: { id: string; role: Role; status: PlayerStatus; disguiseLeft: boolean; disguisedPing: number };
  seen: SeenPlayer[];
  /** Fugitivos ao alcance para apanhar (só para caçadores). */
  catchable: { id: string; name: string; dist: number }[];
  /** Distância ao caçador mais próximo, arredondada (só fugitivos, só se < dangerDist). */
  danger: number | null;
  ping: number;
  winner: "cacadores" | "fugitivos" | null;
}

export interface GpsFix {
  lat: number;
  lng: number;
  acc: number;
  at: number;
}

export type GpsRequest =
  | { action: "criar"; name: string }
  | { action: "entrar"; code: string; name: string }
  | { action: "iniciar"; code: string; id: string; token: string; settings: GpsSettings; center: LatLng }
  | { action: "sync"; code: string; id: string; token: string; fix?: GpsFix }
  | { action: "apanhar"; code: string; id: string; token: string; target: string }
  | { action: "fui-apanhado"; code: string; id: string; token: string }
  | { action: "disfarce"; code: string; id: string; token: string }
  | { action: "sair"; code: string; id: string; token: string };

export interface GpsSession {
  code: string;
  id: string;
  token: string;
}

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Distância em metros entre dois pontos (haversine). */
export function distance(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Desloca um ponto `m` metros numa direcção (radianos, 0 = norte). */
export function offset(p: LatLng, m: number, bearing: number): LatLng {
  const dLat = (m * Math.cos(bearing)) / R;
  const dLng = (m * Math.sin(bearing)) / (R * Math.cos(rad(p.lat)));
  return { lat: p.lat + (dLat * 180) / Math.PI, lng: p.lng + (dLng * 180) / Math.PI };
}

/** Segundos desde o início → número do radar (0 = ainda nenhum; 1 = no fim da espera). */
export function gpsPingIndex(elapsedSec: number, s: GpsSettings) {
  const t = elapsedSec - s.hideTime * 60;
  return t < 0 ? 0 : Math.floor(t / (s.pingEvery * 60)) + 1;
}

/** Instante (segundos desde o início) do radar número `idx`. */
export const gpsPingTime = (idx: number, s: GpsSettings) => s.hideTime * 60 + (idx - 1) * s.pingEvery * 60;

/** Raio da zona (metros): encolhe da espera até 80% da duração. */
export function gpsZoneRadius(elapsedSec: number, s: GpsSettings, minFactor: number = GPS.zoneMinFactor) {
  const start = s.hideTime * 60;
  const end = s.duration * 60 * 0.8;
  const f = Math.min(1, Math.max(0, (elapsedSec - start) / Math.max(1, end - start)));
  return s.radius * (1 - (1 - minFactor) * f);
}
