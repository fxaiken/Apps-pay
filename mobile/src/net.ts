// Ligação entre telemóveis sem servidor próprio.
//
// O telemóvel de quem cria a sala é o árbitro (corre a mesma lógica do servidor web, em
// `local-server.ts`). Os outros enviam-lhe pedidos por brokers MQTT públicos e gratuitos, que
// só reencaminham mensagens: usamos vários ao mesmo tempo para a partida não depender de um só.
//
// As mensagens vão cifradas (AES-GCM) com uma chave tirada do código da sala, e o tópico é um
// resumo (hash) do código: quem espreitar o broker não vê nem o código nem as posições.

import mqtt, { type MqttClient } from "mqtt";

const DEFAULT_BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://mqtt.eclipseprojects.io:443/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

const BROKERS = ((import.meta.env.VITE_MQTT_BROKERS as string | undefined) ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const brokerList = () => (BROKERS.length ? BROKERS : DEFAULT_BROKERS);

/** Código de sala: 6 caracteres sem os que se confundem (0/O, 1/I/L). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .split("")
    .filter((c) => CODE_ALPHABET.includes(c))
    .join("")
    .slice(0, CODE_LENGTH);

const enc = new TextEncoder();
const dec = new TextDecoder();

interface RoomCrypto {
  topic: string;
  key: CryptoKey;
}

const cryptoCache = new Map<string, Promise<RoomCrypto>>();

function roomCrypto(code: string): Promise<RoomCrypto> {
  let p = cryptoCache.get(code);
  if (!p) {
    p = (async () => {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`sumico-topico-v1|${code}`)));
      const topic = `sumico-v1/${Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("")}`;
      const base = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey(
        { name: "PBKDF2", hash: "SHA-256", salt: enc.encode("sumico-chave-v1"), iterations: 60_000 },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      );
      return { topic, key };
    })();
    cryptoCache.set(code, p);
  }
  return p;
}

async function seal(rc: RoomCrypto, msg: unknown): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, rc.key, enc.encode(JSON.stringify(msg))));
  const out = new Uint8Array(12 + data.length);
  out.set(iv);
  out.set(data, 12);
  return out;
}

async function open<T>(rc: RoomCrypto, bytes: Uint8Array): Promise<T | null> {
  if (bytes.length < 13) return null;
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, rc.key, bytes.slice(12));
    return JSON.parse(dec.decode(plain)) as T;
  } catch {
    return null; // outra sala com o mesmo tópico, ou lixo: ignora
  }
}

// ------------------------------------------------------------------ brokers

type Handler = (topic: string, payload: Uint8Array) => void;

/** Ligação a todos os brokers ao mesmo tempo; publica em todos e entrega cada mensagem uma vez. */
class Mesh {
  private clients: MqttClient[] = [];
  private subs = new Set<string>();
  private handlers = new Set<Handler>();
  private seen = new Map<string, number>();

  constructor() {
    const clientId = `sumico_${Math.random().toString(36).slice(2, 12)}`;
    for (const url of brokerList()) {
      const c = mqtt.connect(url, {
        clientId: `${clientId}_${this.clients.length}`,
        keepalive: 30,
        reconnectPeriod: 3000,
        connectTimeout: 8000,
        clean: true,
      });
      c.on("connect", () => {
        for (const t of this.subs) c.subscribe(t, { qos: 0 });
      });
      c.on("message", (topic, payload) => this.deliver(topic, new Uint8Array(payload)));
      c.on("error", () => {
        /* tenta de novo sozinho */
      });
      this.clients.push(c);
    }
  }

  connectedCount() {
    return this.clients.filter((c) => c.connected).length;
  }

  /** Espera até haver pelo menos um broker ligado. */
  async ready(timeoutMs = 10_000) {
    const end = Date.now() + timeoutMs;
    while (this.connectedCount() === 0) {
      if (Date.now() > end) return false;
      await new Promise((r) => setTimeout(r, 150));
    }
    return true;
  }

  subscribe(topic: string) {
    if (this.subs.has(topic)) return;
    this.subs.add(topic);
    for (const c of this.clients) if (c.connected) c.subscribe(topic, { qos: 0 });
  }

  unsubscribe(topic: string) {
    this.subs.delete(topic);
    for (const c of this.clients) if (c.connected) c.unsubscribe(topic);
  }

  publish(topic: string, payload: Uint8Array) {
    let sent = 0;
    for (const c of this.clients) {
      if (!c.connected) continue;
      c.publish(topic, payload as unknown as Buffer, { qos: 0 });
      sent++;
    }
    return sent;
  }

  on(h: Handler) {
    this.handlers.add(h);
    return () => this.handlers.delete(h);
  }

  private deliver(topic: string, payload: Uint8Array) {
    // a mesma mensagem chega por vários brokers: o IV (12 primeiros bytes) identifica-a
    const id = topic + Array.from(payload.slice(0, 12)).join(",");
    const now = Date.now();
    if (this.seen.has(id)) return;
    this.seen.set(id, now);
    if (this.seen.size > 2000) for (const [k, t] of this.seen) if (now - t > 60_000) this.seen.delete(k);
    for (const h of this.handlers) h(topic, payload);
  }
}

let mesh: Mesh | null = null;
const getMesh = () => (mesh ??= new Mesh());

export const brokersOnline = () => mesh?.connectedCount() ?? 0;

// ------------------------------------------------------------------ pedidos (jogador → anfitrião)

interface Request {
  id: string;
  from: string;
  body: unknown;
}
interface Reply {
  id: string;
  status: number;
  data: unknown;
}

export class NetError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const me = (() => {
  const k = "sumico-dispositivo";
  let id = localStorage.getItem(k);
  if (!id) {
    id = Math.random().toString(36).slice(2, 12);
    localStorage.setItem(k, id);
  }
  return id;
})();

const pending = new Map<string, (r: Reply) => void>();
let replyListener = false;

/** Envia um pedido ao telemóvel anfitrião da sala `code` e espera a resposta. */
export async function request<T>(code: string, body: unknown, timeoutMs = 9000): Promise<T> {
  const m = getMesh();
  const rc = await roomCrypto(code);
  const replyTopic = `${rc.topic}/r/${me}`;
  m.subscribe(replyTopic);
  if (!replyListener) {
    replyListener = true;
    m.on(async (topic, payload) => {
      if (!topic.endsWith(`/r/${me}`)) return;
      for (const p of cryptoCache.values()) {
        const c = await p;
        if (!topic.startsWith(c.topic + "/r/")) continue;
        const r = await open<Reply>(c, payload);
        if (r) pending.get(r.id)?.(r);
      }
    });
  }
  if (!(await m.ready())) throw new NetError("Sem internet: não foi possível ligar a nenhum servidor de mensagens.", 0);

  const id = crypto.getRandomValues(new Uint32Array(2)).join("-");
  const msg = await seal(rc, { id, from: me, body } satisfies Request);
  return new Promise<T>((resolve, reject) => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const done = () => {
      pending.delete(id);
      timers.forEach(clearTimeout);
    };
    pending.set(id, (r) => {
      done();
      if (r.status >= 200 && r.status < 300) resolve(r.data as T);
      else reject(new NetError((r.data as { error?: string })?.error ?? "Erro na sala.", r.status));
    });
    // o anfitrião ignora repetições do mesmo pedido (responde com a resposta guardada)
    m.publish(`${rc.topic}/q`, msg);
    timers.push(setTimeout(() => m.publish(`${rc.topic}/q`, msg), 2500));
    timers.push(setTimeout(() => m.publish(`${rc.topic}/q`, msg), 5500));
    timers.push(
      setTimeout(() => {
        done();
        reject(new NetError("O telemóvel de quem criou a sala não responde.", 0));
      }, timeoutMs),
    );
  });
}

// ------------------------------------------------------------------ anfitrião

/** Começa a servir a sala `code`: responde aos pedidos dos outros jogadores com `handle`. */
export async function host(code: string, handle: (body: unknown) => Promise<{ status: number; data: unknown }>) {
  const m = getMesh();
  const rc = await roomCrypto(code);
  const qTopic = `${rc.topic}/q`;
  const answered = new Map<string, Promise<{ status: number; data: unknown }>>();
  m.subscribe(qTopic);
  const off = m.on(async (topic, payload) => {
    if (topic !== qTopic) return;
    const req = await open<Request>(rc, payload);
    if (!req || typeof req.id !== "string" || typeof req.from !== "string") return;
    let res = answered.get(req.id);
    if (!res) {
      res = handle(req.body);
      answered.set(req.id, res);
      if (answered.size > 300) answered.delete(answered.keys().next().value as string);
    }
    const r = await res;
    m.publish(`${rc.topic}/r/${req.from}`, await seal(rc, { id: req.id, ...r } satisfies Reply));
  });
  return () => {
    off();
    m.unsubscribe(qTopic);
  };
}
