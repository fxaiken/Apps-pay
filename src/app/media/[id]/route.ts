import { getDb, one } from "@/lib/store/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = (await getDb()) ? await one("SELECT mime,bytes FROM media WHERE id=?", [id]) : undefined;
  if (!row) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(row.bytes as ArrayBuffer), {
    headers: { "Content-Type": String(row.mime), "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
