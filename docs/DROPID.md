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
| `AUDD_API_TOKEN` | Reconhecimento de áudio real (<https://audd.io>) | Modo demonstração com faixas fictícias |
| `YOUTUBE_API_KEY` | Ler descrição + comentários do YouTube | Cole o texto manualmente |
| `ANTHROPIC_API_KEY` | Aba Perguntar | Aba mostra aviso |

O microfone só funciona em **HTTPS** (ou `localhost`). Os dados ficam no navegador (localStorage).

## Código
- `src/lib/dropid/parse.ts` — lê "12:30 Artista - Título [Label]" em descrições e comentários
- `src/lib/dropid/build.ts` — junta citações em slots por tempo, soma votos
- `src/lib/dropid/recorder.ts` — microfone, trechos de áudio, Wake Lock
- `src/lib/dropid/store.ts` — estado local (sets, votos, crate, pontos, DJs seguidos)
- `src/app/api/dropid/{identify,import,ask}` — fingerprint, importação, assistente
- `src/components/dropid/` — telas
