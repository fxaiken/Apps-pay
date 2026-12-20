import type { GpsRequest, GpsSession } from "@shared/protocol";
import { closeLocalRoom, createLocalRoom, handleLocal, isHosting, resumeLocalRoom } from "./local-server";
import { cleanCode, NetError, request } from "./net";

const SERVER_KEY = "sumico-servidor";
const SESSION_KEY = "sumico-sessao";
const NAME_KEY = "sumico-nome";

export const defaultServer = (import.meta.env.VITE_SERVER_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export function getServer() {
  return localStorage.getItem(SERVER_KEY) || defaultServer;
}

export function setServer(url: string) {
  const clean = url.trim().replace(/\/$/, "");
  if (clean) localStorage.setItem(SERVER_KEY, clean);
  else localStorage.removeItem(SERVER_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Sessão no jogo online. `host`: este telemóvel é o árbitro da sala. */
export type Session = GpsSession & { host?: boolean };

async function viaHttp<T>(server: string, body: GpsRequest): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${server}/api/sumico-gps`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Sem ligação ao servidor. Verifica a internet.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? `Erro do servidor (${res.status}).`, res.status);
  return data;
}

/**
 * Fala com a sala. Sem servidor configurado (o normal): quem cria a sala é o árbitro e os outros
 * falam com ele pela internet (ver net.ts). Com um servidor próprio configurado, usa-o por HTTP.
 */
export async function api<T>(body: GpsRequest): Promise<T> {
  const server = getServer();
  if (server) return viaHttp<T>(server, body);

  try {
    if (body.action === "criar") return (await createLocalRoom(String(body.name ?? ""))) as T;
    if (body.action === "entrar") {
      const code = cleanCode(String(body.code ?? ""));
      const res = await request<GpsSession>(code, { ...body, code });
      return { ...res, code } as T;
    }
    const code = String(body.code ?? "");
    if (isHosting(code) || (await resumeLocalRoomIfSaved(code))) {
      const r = await handleLocal(body);
      if (body.action === "sair") closeLocalRoom();
      if (r.status >= 300) throw new ApiError((r.data as { error?: string }).error ?? "Erro na sala.", r.status);
      return r.data as T;
    }
    return await request<T>(code, body);
  } catch (err) {
    if (err instanceof NetError) throw new ApiError(err.message, err.status);
    throw err;
  }
}

async function resumeLocalRoomIfSaved(code: string) {
  return savedSession()?.host === true && savedSession()?.code === code && (await resumeLocalRoom(code));
}

export const savedSession = (): Session | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as Session | null;
  } catch {
    return null;
  }
};
export const saveSession = (s: Session | null) =>
  s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY);

export const savedName = () => localStorage.getItem(NAME_KEY) ?? "";
export const saveName = (n: string) => localStorage.setItem(NAME_KEY, n);
