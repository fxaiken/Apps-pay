import {
  catchPlayer,
  createGpsRoom,
  GpsRoomError,
  gpsSync,
  joinGpsRoom,
  leaveGpsRoom,
  reportCaught,
  startGpsGame,
  applyDisguise,
} from "@/lib/sumico-gps/rooms";
import type { GpsRequest } from "@/lib/sumico-gps/protocol";

export const dynamic = "force-dynamic";

// A app móvel corre noutra origem (https://localhost dentro do Capacitor): permitir CORS.
// Não há cookies: a autenticação vai no corpo (id + token da sessão do jogo).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: CORS });

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/** API do Sumiço GPS (app móvel). */
export async function POST(request: Request) {
  let body: GpsRequest;
  try {
    body = (await request.json()) as GpsRequest;
  } catch {
    return json({ error: "JSON inválido." }, 400);
  }
  try {
    switch (body.action) {
      case "criar":
        return json(await createGpsRoom(body.name));
      case "entrar":
        return json(await joinGpsRoom(body.code, body.name));
      case "iniciar":
        await startGpsGame(body.code, body.id, body.token, body.settings, body.center);
        return json({ ok: true });
      case "sync":
        return json(await gpsSync(body.code, body.id, body.token, body.fix));
      case "apanhar":
        await catchPlayer(body.code, body.id, body.token, body.target);
        return json({ ok: true });
      case "fui-apanhado":
        await reportCaught(body.code, body.id, body.token);
        return json({ ok: true });
      case "disfarce":
        await applyDisguise(body.code, body.id, body.token);
        return json({ ok: true });
      case "sair":
        await leaveGpsRoom(body.code, body.id, body.token);
        return json({ ok: true });
      default:
        return json({ error: "Acção desconhecida." }, 400);
    }
  } catch (err) {
    if (err instanceof GpsRoomError) return json({ error: err.message }, err.status);
    console.error("sumico-gps", err);
    return json({ error: "Erro no servidor do jogo." }, 500);
  }
}
