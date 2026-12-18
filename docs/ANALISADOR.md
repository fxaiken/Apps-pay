# Analisador de Perfis

App Next.js que analisa perfis do Instagram, mostra como aumentar o alcance, baixa publicações
e gera ideias de conteúdo com IA pesquisando tendências na internet.

## Como rodar

```bash
npm install
cp .env.example .env.local   # preencha as chaves (opcional)
npm run dev                  # http://localhost:3000
```

Sem nenhuma chave o app funciona em **modo demonstração** (dados simulados; o mesmo @ gera sempre os mesmos dados).

## Funções

| Aba | O que faz |
|---|---|
| Visão geral | Seguidores, taxa de engajamento vs. referência do mercado, frequência, nota do perfil (0–100), recomendações priorizadas para ganhar alcance, desempenho por formato, tendência semanal, melhores posts |
| Publicações | Grade com filtro por formato e ordenação; baixar cada mídia ou todas; exportar CSV/JSON |
| Horários | Mapa de calor dia × hora do engajamento médio + top 5 horários |
| Hashtags e legendas | Quais hashtags puxam o engajamento para cima/baixo; melhor tamanho de legenda |
| Comparar | Até 5 perfis lado a lado (o seu + concorrentes/referências) |
| Ideias com IA | Claude pesquisa tendências do nicho na web e devolve diagnóstico, 10 ideias com roteiro e CTA, calendário de 2 semanas e experimentos A/B, com fontes |

Também dá para **importar** um JSON exportado antes (analisar offline ou guardar histórico).

## Publicar na internet (Vercel, grátis)

1. Entre em <https://vercel.com> com sua conta do GitHub.
2. **Add New → Project**, escolha o repositório `Apps-pay` e clique em **Deploy**. Em ~2 min você recebe um link `https://….vercel.app`.
3. Em **Settings → Environment Variables**, crie `APP_PASSWORD` (a senha para abrir o site) e, se quiser ideias com IA, `ANTHROPIC_API_KEY`.
4. Abra o site e clique em **Conectar Instagram**: a página `/configurar` guia você e gera `IG_USER_ID` e `IG_ACCESS_TOKEN`.
5. Cole esses dois valores em **Environment Variables** e clique em **Deployments → Redeploy**.

Pronto: cole o link de um perfil e a análise usa os números reais.

## Instalar como app no celular

O site é um app instalável (PWA): ícone na tela inicial, abre em tela cheia e mostra uma tela própria quando está sem internet.

- **Android (Chrome, Samsung Internet, Edge):** abra o site e toque em **Instalar app** no topo (ou menu ⋮ → **Instalar app**).
- **iPhone/iPad:** abra no **Safari**, toque em **Compartilhar** → **Adicionar à Tela de Início**. O botão **Instalar app** mostra esse passo a passo.
- **Computador (Chrome/Edge):** ícone de instalar na barra de endereço.

O app instalado é o mesmo site: atualizações publicadas na Vercel chegam sozinhas.

## Dados reais do Instagram

O app usa somente a **API oficial (Instagram Graph API)**, sem scraping, que viola os termos do Instagram e pode bloquear sua conta.

1. Converta sua conta para Profissional (Business ou Creator) e ligue-a a uma Página do Facebook.
2. Crie um app em <https://developers.facebook.com> e adicione o produto Instagram Graph API.
3. Gere um token de longa duração com `instagram_basic`, `instagram_manage_insights` e `pages_read_engagement`.
4. Descubra o `IG_USER_ID` (`GET /me/accounts` → página → `instagram_business_account`).
5. Preencha `.env.local`.

Limitações da API:
- **Sua conta**: até 100 posts mais recentes com curtidas, comentários e links das mídias.
- **Outras contas**: via *Business Discovery*, só contas Business/Creator públicas, até 50 posts. Contas pessoais não podem ser analisadas.
- Os links de mídia da CDN expiram; baixe logo depois de analisar.

## Estrutura

```
src/lib/insta/
  types.ts      tipos de perfil, post e análise
  analyze.ts    motor de análise + recomendações + export CSV
  graph.ts      cliente da Instagram Graph API (só no servidor)
  demo.ts       gerador de dados de demonstração
src/app/api/
  profile/      GET  ?username=  -> perfil (API real ou demo)
  media/        GET  ?url=       -> download de mídia (só CDNs do Instagram)
  ideas/        POST             -> ideias com Claude + pesquisa na web
src/components/analyzer/         interface (dashboard, painéis, ideias)
```

## Próximas funções sugeridas

- Histórico: salvar análises num banco (ex.: Postgres/Supabase) e mostrar o crescimento de seguidores ao longo do tempo
- Insights privados da sua conta (alcance, impressões, salvamentos, compartilhamentos) via `/{media-id}/insights`
- Análise de imagem com IA: qual estilo visual, cor ou rosto na capa performa melhor
- Transcrição dos Reels e análise dos ganchos dos primeiros 3 segundos
- Gerador de legendas e hashtags para um post novo, no tom do perfil
- Previsão de desempenho antes de publicar (comparando com posts parecidos)
- Agendamento de posts (Content Publishing API) nos melhores horários
- Resumo semanal por e-mail/WhatsApp com as próximas ações
- Análise dos comentários (sentimento, perguntas frequentes → ideias de conteúdo)
- Suporte a TikTok e YouTube (APIs oficiais)
