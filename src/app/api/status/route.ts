import { isConfigured, magiFetch } from "@/lib/magi-server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isConfigured) return Response.json({ configured: false, online: false });
  try {
    const res = await magiFetch("/health", { signal: AbortSignal.timeout(5000) });
    const data = res.ok ? ((await res.json()) as { queue?: number }) : {};
    return Response.json({ configured: true, online: res.ok, queue: data.queue ?? 0 });
  } catch {
    return Response.json({ configured: true, online: false });
  }
}
