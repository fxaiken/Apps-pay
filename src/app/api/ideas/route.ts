import Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 300;

const SYSTEM = `Você é um estrategista de conteúdo para Instagram que escreve em português do Brasil.
Recebe um resumo com as métricas de um perfil e um objetivo. Use a pesquisa na web para descobrir
tendências atuais do nicho (formatos, áudios, temas, ganchos) e o que perfis parecidos estão fazendo.

Responda em Markdown com estas seções:
## Diagnóstico rápido (3–5 bullets, baseados nos números)
## O que está em alta no nicho agora (com fontes)
## 10 ideias de posts (para cada: formato, gancho dos primeiros 2s/primeira linha, roteiro curto, CTA, hashtags sugeridas)
## Calendário de 2 semanas (tabela dia | horário | formato | ideia), usando os melhores horários do perfil
## Experimentos para crescer o alcance (3 testes A/B com métrica de sucesso)
Seja específico e prático; não invente números do perfil.`;

interface Body {
  summary: unknown;
  goal?: string;
  competitors?: unknown[];
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  if (!body.summary) return Response.json({ error: "Resumo do perfil ausente." }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: "Configure ANTHROPIC_API_KEY no arquivo .env.local para gerar ideias com IA." }, { status: 401 });
  }

  const client = new Anthropic();
  const userText = [
    `Objetivo: ${body.goal?.slice(0, 500) || "aumentar alcance e seguidores"}`,
    `Resumo do perfil (JSON):\n${JSON.stringify(body.summary)}`,
    body.competitors?.length ? `Perfis de referência/concorrentes (JSON):\n${JSON.stringify(body.competitors)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: userText }];

  try {
    let response: Anthropic.Beta.BetaMessage | undefined;
    // pause_turn: a busca na web pode pausar o turno; reenviamos para continuar.
    for (let i = 0; i < 4; i++) {
      response = await client.beta.messages
        .stream({
          model: "claude-opus-5-5",
          max_tokens: 32000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          thinking: { type: "adaptive" },
          output_config: { effort: "medium" },
          system: SYSTEM,
          tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }],
          messages,
        })
        .finalMessage();
      if (response.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: response.content });
    }

    if (!response) throw new Error("Sem resposta");
    if (response.stop_reason === "refusal") {
      return Response.json({ error: "A IA recusou este pedido. Ajuste o objetivo e tente novamente." }, { status: 422 });
    }

    // Junta o texto de todos os turnos (inclusive os pausados) e as fontes citadas.
    const assistantTurns = [
      ...messages.filter((m) => m.role === "assistant").map((m) => m.content),
      response.content,
    ];
    let text = "";
    const sources = new Map<string, string>();
    for (const content of assistantTurns) {
      if (typeof content === "string") {
        text += content;
        continue;
      }
      for (const block of content) {
        if (block.type !== "text") continue;
        text += block.text;
        for (const c of ("citations" in block && block.citations) || []) {
          if (c.type === "web_search_result_location" && c.url) sources.set(c.url, c.title ?? c.url);
        }
      }
    }

    return Response.json({
      text,
      sources: [...sources.entries()].map(([url, title]) => ({ url, title })),
      truncated: response.stop_reason === "max_tokens",
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: "Configure ANTHROPIC_API_KEY no arquivo .env.local para gerar ideias." }, { status: 401 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "Limite de uso da IA atingido. Tente de novo em instantes." }, { status: 429 });
    }
    if (error instanceof Anthropic.APIError) {
      return Response.json({ error: `Erro da IA (${error.status}): ${error.message}` }, { status: 502 });
    }
    return Response.json({ error: "Falha ao gerar ideias." }, { status: 500 });
  }
}
