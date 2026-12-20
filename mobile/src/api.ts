import type { GpsRequest, GpsSession } from "@shared/protocol";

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

export async function api<T>(body: GpsRequest): Promise<T> {
  const server = getServer();
  if (!server) throw new ApiError("Configura o endereço do servidor (em baixo, no ecrã inicial).", 0);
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

export const savedSession = (): GpsSession | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as GpsSession | null;
  } catch {
    return null;
  }
};
export const saveSession = (s: GpsSession | null) =>
  s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY);

export const savedName = () => localStorage.getItem(NAME_KEY) ?? "";
export const saveName = (n: string) => localStorage.setItem(NAME_KEY, n);
