import { isConfigured, magiFetch, notConfigured, relay, upstreamError } from "@/lib/magi-server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isConfigured) return notConfigured();
  const { id } = await params;
  if (!/^[a-f0-9]{6,32}$/.test(id)) return Response.json({ error: "id inválido" }, { status: 400 });
  try {
    return relay(await magiFetch(`/jobs/${id}`));
  } catch {
    return upstreamError();
  }
}
