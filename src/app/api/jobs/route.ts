import { isConfigured, magiFetch, notConfigured, relay, upstreamError } from "@/lib/magi-server";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export async function POST(request: Request) {
  if (!isConfigured) return notConfigured();

  const form = await request.formData();
  const prompt = String(form.get("prompt") ?? "").trim();
  if (!prompt || prompt.length > 2000) {
    return Response.json({ error: "Escreva um prompt (até 2000 caracteres)." }, { status: 400 });
  }

  const upstream = new FormData();
  upstream.set("prompt", prompt);
  const seed = String(form.get("seed") ?? "").trim();
  if (/^\d{1,10}$/.test(seed)) upstream.set("seed", seed);

  const image = form.get("image");
  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE_BYTES) {
      return Response.json({ error: "A imagem passa de 15 MB." }, { status: 400 });
    }
    upstream.set("image", image, image.name);
  }

  try {
    return relay(await magiFetch("/jobs", { method: "POST", body: upstream }));
  } catch {
    return upstreamError();
  }
}
