import { t } from "./i18n";
import { getState } from "./store";

const API = "https://generativelanguage.googleapis.com/v1beta";
export const hasKey = () => !!getState().settings.geminiKey.trim();
const headers = () => ({ "Content-Type": "application/json", "x-goog-api-key": getState().settings.geminiKey.trim() });
const b64 = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r((f.result as string).split(",")[1]); f.readAsDataURL(b); });

async function fail(r: Response): Promise<never> {
  const j = (await r.json().catch(() => null)) as { error?: { message?: string } } | null, m = j?.error?.message ?? "";
  if (r.status === 429) throw new Error(t("Limite da tua conta Google atingido. Tenta mais tarde ou ativa a faturação.", "Your Google account limit was reached. Try later or enable billing."));
  if (/api key/i.test(m) || r.status === 401 || r.status === 403) throw new Error(t("A chave da IA não foi aceite. Verifica-a nas Definições.", "The AI key was not accepted. Check it in Settings."));
  throw new Error(m || `HTTP ${r.status}`);
}
const call = async (url: string, init?: RequestInit) => {
  let r: Response;
  try { r = await fetch(url, init); } catch { throw new Error(t("Sem ligação à internet.", "No internet connection.")); }
  return r;
};

type Part = { text?: string; inlineData?: { mimeType: string; data: string } };
export async function generateImage(prompt: string, refs: Blob[] = [], aspect = "1:1"): Promise<Blob> {
  const parts: Part[] = [{ text: prompt }];
  for (const r of refs) parts.push({ inlineData: { mimeType: r.type, data: await b64(r) } });
  const res = await call(`${API}/models/${encodeURIComponent(getState().settings.imageModel)}:generateContent`, {
    method: "POST", headers: headers(), body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: aspect } } }),
  });
  if (!res.ok) await fail(res);
  const j = (await res.json()) as { candidates?: { content?: { parts?: Part[] } }[] };
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!img) throw new Error(t("A IA não devolveu imagem. Muda a descrição e tenta de novo.", "The AI returned no image. Change the description and try again."));
  return (await fetch(`data:${img.mimeType};base64,${img.data}`)).blob();
}

type Op = { name: string; done?: boolean; error?: { message?: string }; response?: { generateVideoResponse?: { generatedSamples?: { video?: { uri?: string } }[] } } };
export async function generateVideo(prompt: string, first: Blob, aspect: "9:16" | "16:9", alive: () => boolean): Promise<Blob> {
  const data = await b64(first), url = `${API}/models/${encodeURIComponent(getState().settings.videoModel)}:predictLongRunning`;
  const start = (image: object) => call(url, { method: "POST", headers: headers(), body: JSON.stringify({ instances: [{ prompt, image }], parameters: { aspectRatio: aspect } }) });
  let r = await start({ inlineData: { mimeType: first.type, data } });
  if (r.status === 400) r = await start({ bytesBase64Encoded: data, mimeType: first.type }); // formato usado por versões anteriores da API
  if (!r.ok) await fail(r);
  let op = (await r.json()) as Op;
  for (let i = 0; !op.done && i < 60; i++) {
    await new Promise((f) => setTimeout(f, 10000));
    if (!alive()) throw new Error(t("Cancelado", "Cancelled"));
    const p = await call(`${API}/${op.name}`, { headers: headers() });
    if (!p.ok) await fail(p);
    op = (await p.json()) as Op;
  }
  if (op.error) throw new Error(op.error.message ?? "Veo");
  const uri = op.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
  if (!uri) throw new Error(t("A IA não devolveu vídeo.", "The AI returned no video."));
  const v = await call(uri, { headers: { "x-goog-api-key": getState().settings.geminiKey.trim() } });
  if (!v.ok) await fail(v);
  return new Blob([await v.arrayBuffer()], { type: "video/mp4" });
}
