import Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 300;

const SYSTEM = `Você é o assistente do DropID, um app para descobrir faixas tocadas em sets de DJ.
Responda em português, curto e direto. Você recebe os sets salvos do usuário (tracklists com
tempo em segundos e candidatos votados). Para perguntas como "qual a faixa em 1:02:30 do set X",
procure primeiro nesses dados; depois use a pesquisa na web (1001tracklists, Discogs, Beatport,
SoundCloud, comentários do YouTube, redes do DJ) para confirmar, achar IDs que faltam ou dizer se
um ID não lançado já saiu. Diga o grau de certeza e nunca invente nomes de faixas: se não achar,
diga que ainda é ID e sugira onde perguntar. Formato de faixa: **Artista – Título** [Label].`;

interface Body {
  question?: string;
  sets?: unknown;
  history?: { role: "user" | "assistant"; content: string }[];
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "JSON inválido." }, { status: 400 });
  }
  const question = body.question?.trim().slice(0, 2000);
  if (!question) return Response.json({ error: "Escreva uma pergunta." }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return Response.json({ error: "Configure ANTHROPIC_API_KEY para usar o assistente." }, { status: 401 });
  }

  const client = new Anthropic();
  const context = JSON.stringify(body.sets ?? []).slice(0, 60_000);
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...(body.history ?? []).slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) })),
    { role: "user", content: `Meus sets (JSON):\n${context}\n\nPergunta: ${question}` },
  ];

  try {
    let response: Anthropic.Beta.BetaMessage | undefined;
    const turns: Anthropic.Beta.BetaMessage["content"][] = [];
    for (let i = 0; i < 4; i++) {
      response = await client.beta.messages
        .stream({
          model: "claude-opus-5-5",
          max_tokens: 8000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          thinking: { type: "adaptive" },
          output_config: { effort: "low" },
          system: SYSTEM,
          tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }],
          messages,
        })
        .finalMessage();
      turns.push(response.content);
      if (response.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: response.content });
    }
    if (!response) throw new Error("Sem resposta");
    if (response.stop_reason === "refusal") return Response.json({ error: "A IA recusou esta pergunta." }, { status: 422 });

    let text = "";
    const sources = new Map<string, string>();
    for (const content of turns) {
      for (const block of content) {
        if (block.type !== "text") continue;
        text += block.text;
        for (const c of ("citations" in block && block.citations) || []) {
          if (c.type === "web_search_result_location" && c.url) sources.set(c.url, c.title ?? c.url);
        }
      }
    }
    return Response.json({ text, sources: [...sources.entries()].map(([url, title]) => ({ url, title })) });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return Response.json({ error: "ANTHROPIC_API_KEY inválida." }, { status: 401 });
    if (error instanceof Anthropic.RateLimitError) return Response.json({ error: "Limite de uso da IA atingido. Tente de novo em instantes." }, { status: 429 });
    if (error instanceof Anthropic.APIError) return Response.json({ error: `Erro da IA (${error.status}): ${error.message}` }, { status: 502 });
    return Response.json({ error: "Falha ao responder." }, { status: 500 });
  }
}
