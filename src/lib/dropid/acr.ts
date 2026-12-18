import "server-only";
import { createHmac } from "node:crypto";
import type { Track } from "./types";

/**
 * ACRCloud — reconhecimento por fingerprint com DOIS catálogos no mesmo projeto:
 *  1. o catálogo comercial deles (milhões de faixas lançadas);
 *  2. um "bucket" próprio onde subimos IDs não lançados — é isso que deixa o
 *     app reconhecer faixas que ainda não saíram, como o original faz.
 *
 * Variáveis:
 *  ACR_HOST, ACR_ACCESS_KEY, ACR_ACCESS_SECRET  → projeto de identificação (Audio & Video Recognition)
 *  ACR_BUCKET_ID, ACR_CONSOLE_TOKEN             → bucket próprio + token pessoal (Console API), para enviar IDs
 *  ACR_CONSOLE_HOST                             → opcional, padrão api-v2.acrcloud.com
 */

/** Aceita "identify-eu-west-1.acrcloud.com" ou uma URL completa (https:// por padrão). */
const origin = (host: string) => (/^https?:\/\//.test(host) ? host : `https://${host}`).replace(/\/+$/, "");

export const acrConfigured = () => !!(process.env.ACR_HOST && process.env.ACR_ACCESS_KEY && process.env.ACR_ACCESS_SECRET);
export const bucketConfigured = () => !!(process.env.ACR_BUCKET_ID && process.env.ACR_CONSOLE_TOKEN);

interface AcrMusic {
  title?: string;
  artists?: { name: string }[];
  label?: string;
  score?: number;
  external_metadata?: { spotify?: { track?: { id?: string } } };
}

/** Itens do bucket próprio. Os campos que enviamos em user_defined voltam aqui. */
interface AcrCustom {
  title?: string;
  artist?: string;
  label?: string;
  score?: number;
  user_defined?: Record<string, string>;
  [key: string]: unknown;
}

interface AcrResponse {
  status: { code: number; msg: string };
  metadata?: { music?: AcrMusic[]; custom_files?: AcrCustom[] };
}

export interface AcrResult {
  match: Track | null;
  fromBucket: boolean;
  error?: string;
}

export async function acrIdentify(sample: Blob): Promise<AcrResult> {
  const base = origin(process.env.ACR_HOST!);
  const key = process.env.ACR_ACCESS_KEY!;
  const secret = process.env.ACR_ACCESS_SECRET!;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const toSign = ["POST", "/v1/identify", key, "audio", "1", timestamp].join("\n");
  const signature = createHmac("sha1", secret).update(toSign, "utf8").digest("base64");

  const form = new FormData();
  form.set("sample", sample, "sample.wav");
  form.set("sample_bytes", String(sample.size));
  form.set("access_key", key);
  form.set("data_type", "audio");
  form.set("signature_version", "1");
  form.set("signature", signature);
  form.set("timestamp", timestamp);

  const res = await fetch(`${base}/v1/identify`, { method: "POST", body: form });
  const data = (await res.json()) as AcrResponse;
  const code = data.status?.code;
  if (code === 1001) return { match: null, fromBucket: false }; // nada encontrado
  if (code !== 0) return { match: null, fromBucket: false, error: `ACRCloud: ${data.status?.msg ?? res.status}` };

  // Bucket próprio primeiro: se bateu com um ID que a gente subiu, é ele.
  const custom = data.metadata?.custom_files?.[0];
  if (custom) return { match: customToTrack(custom), fromBucket: true };

  const m = data.metadata?.music?.[0];
  if (m?.title) {
    const spotifyId = m.external_metadata?.spotify?.track?.id;
    return {
      match: {
        artist: m.artists?.map((a) => a.name).join(", ") || "Desconhecido",
        title: m.title,
        label: m.label || undefined,
        links: spotifyId ? { spotify: `https://open.spotify.com/track/${spotifyId}` } : undefined,
      },
      fromBucket: false,
    };
  }
  return { match: null, fromBucket: false };
}

function customToTrack(c: AcrCustom): Track {
  const field = (k: string) => (typeof c[k] === "string" ? (c[k] as string) : c.user_defined?.[k]);
  const title = field("track_title") ?? c.title ?? "ID";
  const artist = field("artist") ?? "ID";
  const released = field("released") === "true";
  return { artist, title, label: field("label") || undefined, unreleased: !released || undefined };
}

export interface BucketUpload {
  file: Blob;
  artist: string;
  title: string;
  label?: string;
  part?: number;
}

/** Envia um trecho de áudio para o bucket próprio (Console API v2). */
export async function acrUpload({ file, artist, title, label, part }: BucketUpload): Promise<{ ok: boolean; error?: string }> {
  const base = origin(process.env.ACR_CONSOLE_HOST || "api-v2.acrcloud.com");
  const form = new FormData();
  form.set("file", file, "id.wav");
  form.set("data_type", "audio");
  form.set("title", `${artist} - ${title}${part ? ` (parte ${part})` : ""}`.slice(0, 200));
  form.set("user_defined", JSON.stringify({ artist, track_title: title, label: label ?? "", released: "false" }));

  const res = await fetch(`${base}/api/buckets/${encodeURIComponent(process.env.ACR_BUCKET_ID!)}/files`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${process.env.ACR_CONSOLE_TOKEN}` },
    body: form,
  });
  if (res.ok) return { ok: true };
  let msg = `${res.status}`;
  try {
    const j = (await res.json()) as { message?: string; error?: { message?: string } };
    msg = j.message ?? j.error?.message ?? msg;
  } catch {
    // corpo não-JSON
  }
  return { ok: false, error: `ACRCloud (${msg})` };
}
