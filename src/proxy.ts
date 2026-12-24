import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Páginas do analisador de Instagram: proteção opcional por senha (APP_PASSWORD), para que
 * estranhos não usem o token do Instagram nem os créditos de IA. A loja fica sempre aberta;
 * o painel /admin tem o seu próprio início de sessão.
 */
const ANALYZER = /^\/(?:analisador|configurar|api\/(?:ideas|media|profile|setup))(?:\/|$)/i;
/** Endereços sem versão inglesa. */
const NO_LANG = /^\/(?:admin|api|analisador|configurar|media)(?:\/|$)/i;

function authorized(request: NextRequest, password: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Basic ")) return false;
  try {
    const decoded = atob(header.slice(6));
    return decoded.slice(decoded.indexOf(":") + 1) === password;
  } catch {
    // cabeçalho malformado: cai no pedido de senha
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const english = /^\/en(?=\/|$)/.test(pathname);
  const path = english ? pathname.slice(3) || "/" : pathname;

  const password = process.env.APP_PASSWORD;
  if (password && ANALYZER.test(path) && !authorized(request, password)) {
    return new NextResponse("Senha necessária.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Analisador de Perfis", charset="UTF-8"' },
    });
  }

  const url = request.nextUrl.clone();
  if (english && NO_LANG.test(path)) {
    url.pathname = path;
    return NextResponse.redirect(url);
  }
  const headers = new Headers(request.headers);
  headers.set("x-nr-lang", english ? "en" : "pt");
  headers.set("x-nr-path", path);
  if (!english) return NextResponse.next({ request: { headers } });
  url.pathname = path;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|loja/|brand/|products/).*)"],
};
