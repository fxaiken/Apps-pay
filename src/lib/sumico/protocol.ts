// Tipos e constantes partilhados entre o servidor e o browser no modo multijogador.

export type Role = "cacador" | "fugitivo" | "espectador";
export type PlayerStatus = "vivo" | "apanhado" | "sem-energia" | "desligado";
export type Phase = "sala" | "jogo" | "fim";

export interface RoomSettings {
  duration: number; // segundos
  hunters: number;
  pingEvery: number; // segundos
}

export const DEFAULT_SETTINGS: RoomSettings = { duration: 180, hunters: 1, pingEvery: 20 };
export const DURATIONS = [120, 180, 300];
export const PING_OPTIONS = [15, 20, 30];

export const MP = {
  headStart: 15, // segundos em que os caçadores ficam parados
  vision: 180,
  catchDist: 24,
  hunterSpeed: 165,
  hiderSpeed: 150,
  maxPlayers: 10,
  onlineMs: 8000,
  pollMs: 100,
} as const;

export interface PlayerSummary {
  id: string;
  name: string;
  role: Role;
  status: PlayerStatus;
  online: boolean;
  score: number;
  catches: number;
  isHost: boolean;
}

export interface SeenActor {
  id: string;
  name: string;
  role: Role;
  x: number;
  y: number;
  /** "vivo": posição real e actual; "radar": posição aproximada do último radar. */
  kind: "vivo" | "radar";
}

export interface SyncResponse {
  now: number;
  code: string;
  phase: Phase;
  hostId: string;
  settings: RoomSettings;
  seed: number;
  gameId: number;
  startAt: number;
  players: PlayerSummary[];
  me: { id: string; role: Role; status: PlayerStatus };
  seen: SeenActor[];
  winner: "cacadores" | "fugitivos" | null;
}

export interface MyState {
  game: number;
  x: number;
  y: number;
  hidden: boolean;
  disguised: boolean;
  energyOut: boolean;
  coins: number;
}

export type ApiRequest =
  | { action: "criar"; name: string }
  | { action: "entrar"; code: string; name: string }
  | { action: "iniciar"; code: string; id: string; token: string; settings: RoomSettings }
  | { action: "sync"; code: string; id: string; token: string; state?: MyState }
  | { action: "sair"; code: string; id: string; token: string };

export interface Session {
  code: string;
  id: string;
  token: string;
}

/** Número do radar actual (0 = ainda nenhum). */
export function pingIndex(elapsedMs: number, pingEvery: number) {
  const t = elapsedMs / 1000 - MP.headStart;
  return t < 0 ? 0 : Math.floor(t / pingEvery);
}
