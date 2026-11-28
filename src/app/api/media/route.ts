import type { NextRequest } from "next/server";

/**
 * Baixa uma mídia de publicação e devolve como anexo.
 * Só aceita hosts das CDNs do Instagram/Facebook (e o provedor de imagens da demo)
 * para não virar um proxy aberto.
 */
const ALLOWED = [/(^|\.)cdninstagram\.com$/, /(^|\.)fbcdn\.net$/, /(^|\.)picsum\.photos$/];

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("url");
  const name = (request.nextUrl.searchParams.get("name") ?? "publicacao").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);

  let url: URL;
  try {
    url = new URL(raw ?? "");
  } catch {
    return Response.json({ error: "URL inválida." }, { status: 400 });
  }
  if (url.protocol !== "https:" || !ALLOWED.some((re) => re.test(url.hostname))) {
    return Response.json({ error: "Host não permitido." }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(url, { cache: "no-store", redirect: "follow" });
  } catch {
    return Response.json({ error: "Não foi possível conectar ao servidor da mídia." }, { status: 502 });
  }
  const finalHost = new URL(upstream.url).hostname;
  if (!upstream.ok || !upstream.body || !ALLOWED.some((re) => re.test(finalHost))) {
    return Response.json({ error: `Falha ao baixar (${upstream.status}).` }, { status: 502 });
  }

  const type = upstream.headers.get("content-type") ?? "application/octet-stream";
  const ext = type.includes("video") ? "mp4" : type.includes("png") ? "png" : "jpg";
  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="${name}.${ext}"`,
      "cache-control": "no-store",
    },
  });
}
