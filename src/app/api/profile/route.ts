import type { NextRequest } from "next/server";
import { demoProfile } from "@/lib/insta/demo";
import { parseHandle } from "@/lib/insta/handle";
import { fetchOtherProfile, fetchOwnProfile, fetchOwnUsername, graphConfigured, GraphError } from "@/lib/insta/graph";

export async function GET(request: NextRequest) {
  const parsed = parseHandle(request.nextUrl.searchParams.get("username") ?? "");
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";

  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const { username } = parsed;

  if (forceDemo || !graphConfigured()) {
    return Response.json({ profile: demoProfile(username || "perfil_demo"), live: false });
  }

  try {
    const own = await fetchOwnUsername();
    const profile =
      !username || username.toLowerCase() === own.toLowerCase() ? await fetchOwnProfile() : await fetchOtherProfile(username);
    return Response.json({ profile, live: true });
  } catch (err) {
    const message =
      err instanceof GraphError
        ? `Instagram: ${err.message}. Lembre-se: só é possível analisar contas Business/Creator públicas.`
        : "Falha ao consultar o Instagram.";
    return Response.json({ error: message }, { status: err instanceof GraphError ? 502 : 500 });
  }
}
