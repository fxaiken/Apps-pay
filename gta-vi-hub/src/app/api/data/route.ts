import { dataset } from "@/server/dataset";
import { handler } from "@/server/http";

export const dynamic = "force-dynamic";
export const GET = handler(async (req) => {
  const { body, etag } = dataset();
  const headers = { ETag: etag, "Cache-Control": "no-cache" };
  if (req.headers.get("if-none-match")?.replace(/^W\//, "") === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(body), { headers: { ...headers, "Content-Type": "application/json", "Content-Encoding": "gzip" } });
});
