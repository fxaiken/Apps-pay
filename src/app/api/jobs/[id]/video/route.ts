import { isConfigured, magiFetch, notConfigured, upstreamError } from "@/lib/magi-server";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isConfigured) return notConfigured();
  const { id } = await params;
  if (!/^[a-f0-9]{6,32}$/.test(id)) return Response.json({ error: "id inválido" }, { status: 400 });

  const range = request.headers.get("range");
  try {
    const res = await magiFetch(`/jobs/${id}/video`, { headers: range ? { Range: range } : {} });
    const headers = new Headers();
    for (const key of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const value = res.headers.get(key);
      if (value) headers.set(key, value);
    }
    headers.set("Content-Disposition", `inline; filename="magi2-${id}.mp4"`);
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return upstreamError();
  }
}
