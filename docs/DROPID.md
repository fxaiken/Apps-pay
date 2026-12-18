# DropID — IDs e tracklists de sets de DJ

Web app em **`/dropid`** inspirado no funcionamento do trakd (veja `docs/research/trakd/ANALISE.md`),
reconstruído do nosso jeito, com nome, visual e código próprios.

## Abas
| Aba | O que faz |
|---|---|
| Identificar | Botão grande: grava 10 s e diz a faixa. **Gravar o set inteiro**: amostra a cada intervalo e monta o tracklist com tempos |
| Sets | Seus sets (gravados, importados e 3 exemplos fictícios). Busca, seguir DJs, % identificado, votar no ID certo, sugerir ID num tempo (+10 pts), copiar/baixar tracklist |
| Importar | Link do YouTube/Mixcloud ou texto colado → tracklist a partir da descrição e dos comentários |
| Crate | Faixas salvas, links para Spotify/Apple Music/SoundCloud/Beatport, exportar CSV |
| Perguntar | Chat com IA (Claude + pesquisa na web) sobre seus sets |

## Chaves (todas opcionais — `.env.local` ou Vercel → Environment Variables)
| Variável | Para quê | Sem ela |
|---|---|---|
| `ACR_HOST`, `ACR_ACCESS_KEY`, `ACR_ACCESS_SECRET` | Reconhecimento com ACRCloud (prioridade sobre o AudD) | Usa o AudD, ou o modo demonstração |
| `ACR_BUCKET_ID`, `ACR_CONSOLE_TOKEN` | Base própria de IDs não lançados (enviar faixas pelo app) | Painel “Base de IDs” fica desativado |
| `AUDD_API_TOKEN` | Reconhecimento com AudD (alternativa mais simples, sem base própria) | Modo demonstração com faixas fictícias |
| `YOUTUBE_API_KEY` | Ler descrição + comentários do YouTube | Cole o texto manualmente |
| `ANTHROPIC_API_KEY` | Aba Perguntar | Aba mostra aviso |

O microfone só funciona em **HTTPS** (ou `localhost`). Os dados ficam no navegador (localStorage).

## Configurar o ACRCloud (passo a passo)
1. Crie uma conta em <https://console.acrcloud.com> (há período de teste grátis).
2. **Buckets → Create Bucket**: tipo *Audio*, nome por ex. `dropid-ids`. Anote o **ID** do bucket → `ACR_BUCKET_ID`.
3. **Audio & Video Recognition → Projects → Create Project**: tipo *Recording* (áudio gravado pelo microfone).
   Em *Buckets*, marque **ACRCloud Music** (catálogo comercial) **e** o seu `dropid-ids`.
4. Abra o projeto e copie **Host**, **Access Key** e **Access Secret** → `ACR_HOST`, `ACR_ACCESS_KEY`, `ACR_ACCESS_SECRET`.
5. No menu da conta, **Developer Settings → Personal Access Tokens → Create**, com permissão de buckets → `ACR_CONSOLE_TOKEN`.
6. Coloque as 5 variáveis na Vercel e faça **Redeploy**.
7. Abra `/dropid`: o painel “Base de IDs não lançados” mostra **reconhecimento: ACRCloud**. Suba uma faixa, espere alguns
   minutos e teste o botão com ela tocando.

Os nomes dos menus podem mudar no console do ACRCloud. Se a sua conta for de outra região e o envio falhar, defina
`ACR_CONSOLE_HOST` com o endereço da API de console que aparece na documentação da sua conta.

### Como funciona
- O navegador grava 10 s, converte para **WAV mono 16 kHz** e manda para `/api/dropid/identify`, que assina o pedido
  (HMAC-SHA1) e consulta o ACRCloud. Se bater com a **sua base**, o resultado aparece como “ID não lançado · da sua base”;
  senão vale o catálogo comercial.
- Na base, o arquivo é convertido no navegador para **WAV 8 kHz mono** e enviado em partes de ~4 min (abaixo do limite de
  upload da Vercel). Artista, título e label vão em `user_defined` e voltam no reconhecimento.
- Só suba faixas que você tem direito de usar.

## Código
- `src/lib/dropid/parse.ts` — lê "12:30 Artista - Título [Label]" em descrições e comentários
- `src/lib/dropid/build.ts` — junta citações em slots por tempo, soma votos
- `src/lib/dropid/recorder.ts` — microfone, trechos de áudio, Wake Lock
- `src/lib/dropid/wav.ts` — converte áudio para WAV mono (e corta em partes)
- `src/lib/dropid/acr.ts` — ACRCloud: identificação assinada e envio para o bucket
- `src/lib/dropid/store.ts` — estado local (sets, votos, crate, pontos, DJs seguidos)
- `src/app/api/dropid/{identify,import,ask,bucket}` — fingerprint, importação, assistente, base de IDs
- `src/components/dropid/` — telas
