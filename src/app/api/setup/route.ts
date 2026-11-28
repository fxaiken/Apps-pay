import { graphConfigured } from "@/lib/insta/graph";

const GRAPH = "https://graph.facebook.com";
const VERSION = process.env.IG_GRAPH_VERSION ?? "v23.0";

/** Diz quais chaves já estão configuradas (sem revelar valores). */
export async function GET() {
  return Response.json({
    instagram: graphConfigured(),
    ai: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
    password: Boolean(process.env.APP_PASSWORD),
  });
}

interface SetupBody {
  appId?: string;
  appSecret?: string;
  token?: string;
}

interface GraphErr {
  error?: { message: string };
}

/**
 * Assistente de configuração: troca o token curto do Graph API Explorer por um token
 * de longa duração (~60 dias) e encontra as contas do Instagram ligadas às suas Páginas.
 * Nada é guardado no servidor: os valores voltam para você colar nas variáveis de ambiente.
 */
export async function POST(request: Request) {
  let body: SetupBody;
  try {
    body = (await request.json()) as SetupBody;
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const appId = body.appId?.trim() ?? "";
  const appSecret = body.appSecret?.trim() ?? "";
  const token = body.token?.trim() ?? "";
  if (!/^\d{5,20}$/.test(appId) || !appSecret || !token) {
    return Response.json({ error: "Preencha o ID do app (só números), a chave secreta e o token." }, { status: 400 });
  }

  try {
    const ex = new URL(`${GRAPH}/${VERSION}/oauth/access_token`);
    ex.search = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: token,
    }).toString();
    const exRes = await fetch(ex, { cache: "no-store" });
    const exData = (await exRes.json()) as GraphErr & { access_token?: string; expires_in?: number };
    if (!exRes.ok || !exData.access_token) {
      return Response.json({ error: `Facebook recusou o token: ${exData.error?.message ?? exRes.status}` }, { status: 400 });
    }
    const longToken = exData.access_token;

    const acc = new URL(`${GRAPH}/${VERSION}/me/accounts`);
    acc.search = new URLSearchParams({
      fields: "name,instagram_business_account{id,username,followers_count}",
      access_token: longToken,
    }).toString();
    const accRes = await fetch(acc, { cache: "no-store" });
    const accData = (await accRes.json()) as GraphErr & {
      data?: { name: string; instagram_business_account?: { id: string; username: string; followers_count?: number } }[];
    };
    if (!accRes.ok) {
      return Response.json({ error: `Não consegui listar suas Páginas: ${accData.error?.message ?? accRes.status}` }, { status: 400 });
    }

    const accounts = (accData.data ?? [])
      .filter((p) => p.instagram_business_account)
      .map((p) => ({
        page: p.name,
        igUserId: p.instagram_business_account!.id,
        username: p.instagram_business_account!.username,
        followers: p.instagram_business_account!.followers_count ?? null,
      }));

    return Response.json({
      token: longToken,
      expiresInDays: exData.expires_in ? Math.round(exData.expires_in / 86_400) : null,
      pagesFound: accData.data?.length ?? 0,
      accounts,
    });
  } catch {
    return Response.json({ error: "Não foi possível falar com o Facebook. Tente de novo." }, { status: 502 });
  }
}
