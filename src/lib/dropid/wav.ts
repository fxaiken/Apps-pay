"use client";

/**
 * Converte qualquer áudio que o navegador saiba tocar (webm/opus do microfone,
 * mp3, m4a, wav…) em WAV mono 16-bit numa taxa baixa. É o formato que os
 * serviços de fingerprint preferem (ACRCloud recomenda 8 kHz mono) e deixa os
 * envios pequenos: 8 kHz = 16 KB por segundo.
 */
export async function toWavChunks(input: Blob, sampleRate: number, maxChunkSec = Infinity): Promise<Blob[]> {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await input.arrayBuffer());
  } finally {
    void ctx.close();
  }

  const length = Math.max(1, Math.ceil(decoded.duration * sampleRate));
  const offline = new OfflineAudioContext(1, length, sampleRate);
  const src = offline.createBufferSource();
  src.buffer = decoded; // canais misturados para mono e reamostrados pelo próprio navegador
  src.connect(offline.destination);
  src.start();
  const pcm = (await offline.startRendering()).getChannelData(0);

  const per = Number.isFinite(maxChunkSec) ? Math.floor(maxChunkSec * sampleRate) : pcm.length;
  const chunks: Blob[] = [];
  for (let start = 0; start < pcm.length; start += per) {
    const part = pcm.subarray(start, Math.min(pcm.length, start + per));
    if (part.length < sampleRate * 5 && chunks.length) break; // sobra de <5 s não vale um envio
    chunks.push(encodeWav(part, sampleRate));
  }
  return chunks;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}
