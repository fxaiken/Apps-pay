"use client";

import type { IdentifyResult } from "./types";

/** Grava `ms` milissegundos de um stream de microfone e devolve o áudio. */
export function captureClip(stream: MediaStream, ms: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onerror = () => reject(new Error("Falha na gravação."));
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
    rec.start();
    setTimeout(() => rec.state !== "inactive" && rec.stop(), ms);
  });
}

export async function openMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador não permite gravar áudio.");
  // Sem cancelamento de eco/ruído: eles "limpam" justamente a música.
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
}

export function closeMic(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop());
}

export async function identify(blob: Blob): Promise<IdentifyResult> {
  const form = new FormData();
  form.set("audio", blob, "trecho");
  const res = await fetch("/api/dropid/identify", { method: "POST", body: form });
  const data = (await res.json()) as IdentifyResult;
  if (!res.ok && !data.error) data.error = `Erro ${res.status}`;
  return data;
}

/** Mantém a tela acesa durante a gravação de um set (quando o navegador permite). */
export async function keepAwake(): Promise<(() => void) | null> {
  try {
    const lock = await navigator.wakeLock?.request("screen");
    return lock ? () => void lock.release() : null;
  } catch {
    return null;
  }
}
