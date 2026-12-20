import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Proteção opcional por senha. Se APP_PASSWORD estiver definido, o navegador pede
 * usuário e senha (qualquer usuário + essa senha). Evita que estranhos usem
 * seu token do Instagram e seus créditos de IA.
 */
export function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      if (decoded.slice(decoded.indexOf(":") + 1) === password) return NextResponse.next();
    } catch {
      // cabeçalho malformado: cai no pedido de senha
    }
  }
  return new NextResponse("Senha necessária.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Analisador de Perfis", charset="UTF-8"' },
  });
}

// A API do Sumiço GPS fica de fora: é chamada pela app móvel (que não consegue responder ao
// pedido de senha do browser) e não usa nenhuma chave privada do servidor.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/sumico-gps).*)"],
};
