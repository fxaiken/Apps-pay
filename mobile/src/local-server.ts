// O "servidor" da sala a correr dentro do telemóvel de quem a criou.
// Usa exactamente a mesma lógica do servidor web (src/lib/sumico-gps/rooms.ts), com as salas em memória,
// e guarda uma cópia no telemóvel para sobreviver a o Android fechar a app.

import {
  applyDisguise,
  catchPlayer,
  createGpsRoom,
  GpsRoomError,
  gpsSync,
  joinGpsRoom,
  leaveGpsRoom,
  reportCaught,
  startGpsGame,
} from "@/lib/sumico-gps/rooms";
import { exportMemoryRooms, importMemoryRooms } from "@/lib/sumico/store";
import type { GpsRequest } from "@shared/protocol";
import { host, newRoomCode } from "./net";

const HOST_KEY = "sumico-anfitriao";
const ROOMS_KEY = "sumico-salas";

interface HostState {
  /** Código que os jogadores escrevem (6 caracteres). */
  code: string;
  /** Código interno da sala na lógica do servidor. */
  internal: string;
}

let state: HostState | null = null;
let stopHosting: (() => void) | null = null;
let lastSave = 0;

function save(force = false) {
  if (!state) return;
  if (!force && Date.now() - lastSave < 3000) return;
  lastSave = Date.now();
  try {
    localStorage.setItem(ROOMS_KEY, exportMemoryRooms());
  } catch {
    /* sem espaço: não é grave */
  }
}

async function dispatch(body: GpsRequest): Promise<unknown> {
  switch (body.action) {
    case "entrar":
      return joinGpsRoom(state?.internal, body.name);
    case "iniciar":
      await startGpsGame(state?.internal, body.id, body.token, body.settings, body.center);
      return { ok: true };
    case "sync":
      return gpsSync(state?.internal, body.id, body.token, body.fix);
    case "apanhar":
      await catchPlayer(state?.internal, body.id, body.token, body.target);
      return { ok: true };
    case "fui-apanhado":
      await reportCaught(state?.internal, body.id, body.token);
      return { ok: true };
    case "disfarce":
      await applyDisguise(state?.internal, body.id, body.token);
      return { ok: true };
    case "sair":
      await leaveGpsRoom(state?.internal, body.id, body.token);
      return { ok: true };
    default:
      throw new GpsRoomError("Acção desconhecida.", 400);
  }
}

/** Trata um pedido (de outro telemóvel ou do próprio anfitrião). */
export async function handleLocal(body: GpsRequest): Promise<{ status: number; data: unknown }> {
  if (!state) return { status: 404, data: { error: "Esta sala já não existe." } };
  try {
    const data = await dispatch(body);
    if (body.action === "sync") {
      // o código que os jogadores vêem é o de 6 caracteres
      (data as { code: string }).code = state.code;
      save();
    } else save(true);
    return { status: 200, data };
  } catch (err) {
    if (err instanceof GpsRoomError) return { status: err.status, data: { error: err.message } };
    console.error("sumico anfitrião", err);
    return { status: 500, data: { error: "Erro na sala." } };
  }
}

const startServing = async () => {
  stopHosting?.();
  if (!state) return;
  stopHosting = await host(state.code, (b) => handleLocal(b as GpsRequest));
};

/** Cria uma sala servida por este telemóvel. */
export async function createLocalRoom(name: string) {
  const res = await createGpsRoom(name);
  state = { code: newRoomCode(), internal: res.code };
  localStorage.setItem(HOST_KEY, JSON.stringify(state));
  save(true);
  await startServing();
  return { code: state.code, id: res.id, token: res.token, host: true };
}

/** Depois de a app reabrir: volta a servir a sala guardada. */
export async function resumeLocalRoom(code: string) {
  if (state?.code === code) return true;
  try {
    const saved = JSON.parse(localStorage.getItem(HOST_KEY) ?? "null") as HostState | null;
    const rooms = localStorage.getItem(ROOMS_KEY);
    if (!saved || saved.code !== code || !rooms) return false;
    importMemoryRooms(rooms);
    state = saved;
    await startServing();
    return true;
  } catch {
    return false;
  }
}

export const isHosting = (code: string) => state?.code === code;

export function closeLocalRoom() {
  save(true);
  stopHosting?.();
  stopHosting = null;
  state = null;
  localStorage.removeItem(HOST_KEY);
  localStorage.removeItem(ROOMS_KEY);
}
