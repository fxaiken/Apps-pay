const baseUrl = process.env.MAGI_API_URL?.replace(/\/+$/, "") ?? "";
const token = process.env.MAGI_API_TOKEN ?? "";

export const isConfigured = baseUrl.length > 0;

export function magiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${baseUrl}${path}`, { ...init, headers, cache: "no-store" });
}

export function notConfigured(): Response {
  return Response.json(
    { error: "Servidor MAGI-2 não configurado. Defina MAGI_API_URL." },
    { status: 503 },
  );
}

export async function relay(res: Response): Promise<Response> {
  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json" },
  });
}

export function upstreamError(): Response {
  return Response.json({ error: "Não foi possível falar com o servidor MAGI-2." }, { status: 502 });
}
