import { acrConfigured, acrUpload, bucketConfigured } from "@/lib/dropid/acr";

export const maxDuration = 60;

/** Diz à interface o que está configurado (sem expor chaves). */
export function GET() {
  return Response.json({
    recognition: acrConfigured() ? "acrcloud" : process.env.AUDD_API_TOKEN ? "audd" : "demo",
    bucket: bucketConfigured(),
  });
}

/**
 * Recebe UM trecho (WAV ≤ ~4 MB, por causa do limite de upload da Vercel) de
 * uma faixa não lançada e envia para o bucket próprio no ACRCloud. Faixas
 * longas chegam em várias partes com o mesmo artista/título.
 */
export async function POST(request: Request) {
  if (!bucketConfigured()) {
    return Response.json({ error: "Configure ACR_BUCKET_ID e ACR_CONSOLE_TOKEN para montar sua base de IDs." }, { status: 401 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Envie como multipart/form-data." }, { status: 400 });
  }
  const file = form.get("file");
  const artist = String(form.get("artist") ?? "").trim().slice(0, 120);
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  const label = String(form.get("label") ?? "").trim().slice(0, 120) || undefined;
  const part = Number(form.get("part")) || undefined;
  if (!(file instanceof Blob) || file.size < 1000) return Response.json({ error: "Arquivo de áudio ausente." }, { status: 400 });
  if (!artist || !title) return Response.json({ error: "Informe artista e título." }, { status: 400 });

  try {
    const r = await acrUpload({ file, artist, title, label, part });
    return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: 502 });
  } catch {
    return Response.json({ error: "ACRCloud indisponível." }, { status: 502 });
  }
}
