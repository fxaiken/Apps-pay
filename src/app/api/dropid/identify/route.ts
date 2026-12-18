import { DEMO_CATALOG } from "@/lib/dropid/seed";
import type { IdentifyResult, Track } from "@/lib/dropid/types";

export const maxDuration = 60;

/**
 * Reconhecimento por impressão digital de áudio. O navegador grava ~10 s do
 * microfone e manda aqui; repassamos para um serviço de fingerprint (AudD).
 * Sem chave, responde em modo demonstração com faixas fictícias.
 */

interface AudDResult {
  artist?: string;
  title?: string;
  label?: string;
  song_link?: string;
  spotify?: { external_urls?: { spotify?: string } };
  apple_music?: { url?: string };
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ match: null, error: "Envie o áudio como multipart/form-data." } satisfies IdentifyResult, { status: 400 });
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size < 1000) {
    return Response.json({ match: null, error: "Áudio vazio ou curto demais." } satisfies IdentifyResult, { status: 400 });
  }
  if (audio.size > 8 * 1024 * 1024) {
    return Response.json({ match: null, error: "Trecho grande demais (máx. 8 MB)." } satisfies IdentifyResult, { status: 413 });
  }

  const token = process.env.AUDD_API_TOKEN;
  if (!token) return Response.json(demo(audio.size));

  const body = new FormData();
  body.set("api_token", token);
  body.set("return", "spotify,apple_music");
  body.set("file", audio, "trecho.webm");

  try {
    const res = await fetch("https://api.audd.io/", { method: "POST", body });
    const data = (await res.json()) as { status: string; result: AudDResult | null; error?: { error_message?: string } };
    if (data.status !== "success") {
      return Response.json({ match: null, provider: "audd", error: data.error?.error_message ?? "Falha no reconhecimento." } satisfies IdentifyResult, { status: 502 });
    }
    const r = data.result;
    const match: Track | null =
      r?.artist && r.title
        ? {
            artist: r.artist,
            title: r.title,
            label: r.label || undefined,
            links: {
              spotify: r.spotify?.external_urls?.spotify,
              appleMusic: r.apple_music?.url,
              songLink: r.song_link,
            },
          }
        : null;
    return Response.json({ match, provider: "audd" } satisfies IdentifyResult);
  } catch {
    return Response.json({ match: null, provider: "audd", error: "Serviço de reconhecimento indisponível." } satisfies IdentifyResult, { status: 502 });
  }
}

function demo(size: number): IdentifyResult {
  // Determinístico pelo tamanho do trecho; ~1 em 7 não encontra nada, como na vida real.
  const i = size % (DEMO_CATALOG.length + 1);
  return { match: i === DEMO_CATALOG.length ? null : DEMO_CATALOG[i], demo: true, provider: "demo" };
}
