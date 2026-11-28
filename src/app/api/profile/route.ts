import type { NextRequest } from "next/server";
import { demoProfile } from "@/lib/insta/demo";
import { fetchOtherProfile, fetchOwnProfile, fetchOwnUsername, graphConfigured, GraphError } from "@/lib/insta/graph";

export async function GET(request: NextRequest) {
  const username = (request.nextUrl.searchParams.get("username") ?? "").trim().replace(/^@/, "");
  const forceDemo = request.nextUrl.searchParams.get("demo") === "1";

  if (!/^[a-zA-Z0-9._]{0,30}$/.test(username)) {
    return Response.json({ error: "Nome de usuário inválido." }, { status: 400 });
  }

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
