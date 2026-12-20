import { createRoom, joinRoom, leaveRoom, RoomError, startGame, sync } from "@/lib/sumico/rooms";
import type { ApiRequest } from "@/lib/sumico/protocol";

export const dynamic = "force-dynamic";

/** API do modo multijogador do Sumiço: criar/entrar em salas, começar e sincronizar. */
export async function POST(request: Request) {
  let body: ApiRequest;
  try {
    body = (await request.json()) as ApiRequest;
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  try {
    switch (body.action) {
      case "criar":
        return Response.json(await createRoom(body.name));
      case "entrar":
        return Response.json(await joinRoom(body.code, body.name));
      case "iniciar":
        await startGame(body.code, body.id, body.token, body.settings);
        return Response.json({ ok: true });
      case "sync":
        return Response.json(await sync(body.code, body.id, body.token, body.state));
      case "sair":
        await leaveRoom(body.code, body.id, body.token);
        return Response.json({ ok: true });
      default:
        return Response.json({ error: "Acção desconhecida." }, { status: 400 });
    }
  } catch (err) {
    if (err instanceof RoomError) return Response.json({ error: err.message }, { status: err.status });
    console.error("sumico", err);
    return Response.json({ error: "Erro no servidor do jogo." }, { status: 500 });
  }
}
