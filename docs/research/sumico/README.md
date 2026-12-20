# Sumiço: Caça na Cidade — estudo e decisões

## O que estudámos
Os jogos de esconde-esconde por GPS ("IRL hide and seek") seguem quase todos o mesmo esqueleto:

- **Papéis assimétricos**: um ou mais caçadores contra fugitivos.
- **Localização revelada em intervalos**: os caçadores não vêem o fugitivo em tempo real; recebem
  a posição (muitas vezes aproximada) de tempos a tempos.
- **Zona de jogo que encolhe**, obrigando os fugitivos a aproximar-se uns dos outros e dos caçadores.
- **Partidas curtas** com temporizador e lobby por código para jogar com amigos.
- Tecnicamente: app nativa com GPS em segundo plano, mapas (Google/Mapbox) e um backend em tempo real
  (WebSocket/Firebase) para sincronizar posições e eventos da partida.

## O que fizemos diferente
Sumiço é um jogo **original** do mesmo género, não uma cópia: nome, ícone, arte e regras são próprios.

| Ideia do género | Como aparece no Sumiço |
|---|---|
| GPS no mundo real | Cidade gerada aleatoriamente no navegador (sem precisar de sair de casa) |
| Outros jogadores caçam | Caçadores com IA (patrulha → investiga o radar → persegue quando te vêem) |
| Posição revelada em intervalos | **Radar** com margem de erro de ±40 px e contagem visível |
| Zona que encolhe | Zona segura; fora dela perdes energia |
| — | **Arbustos** nos parques que te escondem |
| — | **Disfarce** (6 s fora do radar e da vista) |
| — | Moedas, pontuação e recorde guardado no aparelho |
| — | 8 s de vantagem inicial ("conta até…") |

## Arquitectura
- `src/components/sumico/engine.ts` — motor puro (sem React): mapa, colisões, linha de visão, IA, radar,
  zona. Pode ser testado em Node directamente.
- `src/components/sumico/sumico-game.tsx` — menu, HUD, ciclo `requestAnimationFrame`, desenho em canvas,
  teclado (setas/WASD + Espaço) e joystick virtual por toque.
- `src/app/sumico/page.tsx` — rota `/sumico`.

## Multijogador (lobby por código)
- **Fluxo**: "Jogar com amigos" → nome → *Criar sala* (código de 4 letras) ou *Entrar*. O link
  `/sumico?sala=CODIGO` abre directamente a entrada. O anfitrião escolhe duração, nº de caçadores e
  intervalo do radar; os papéis são sorteados. "Nova ronda" volta a sortear.
- **Rede**: `POST /api/sumico` (`criar`, `entrar`, `iniciar`, `sync`, `sair`). Cada browser envia a sua
  posição ~10×/s e recebe o estado da sala. Os relógios são alinhados pela hora do servidor.
- **O servidor é o árbitro** (`src/lib/sumico/rooms.ts`): decide capturas (distância), fim de jogo e
  **o que cada jogador pode ver** — um caçador só recebe a posição de um fugitivo se o vir (alcance,
  paredes, arbustos, disfarce) ou a zona aproximada no momento do radar. Assim não dá para fazer batota
  a olhar para a rede.
- **Armazenamento** (`src/lib/sumico/store.ts`): em memória por omissão — funciona em `npm run dev`,
  `npm start` e Docker (um só processo). **Na Vercel** (várias instâncias) é obrigatório um Redis:
  defina `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` (ou `KV_REST_API_URL`/`KV_REST_API_TOKEN`
  da integração Upstash da Vercel). Cada jogador só escreve no seu campo e as capturas usam `HSETNX`,
  por isso pedidos simultâneos não se apagam.

## Sumiço GPS (app móvel, mundo real)
Versão para jogar na rua com GPS verdadeiro: `mobile/` (React + Vite + Leaflet + Capacitor) e a API
`/api/sumico-gps` (`src/lib/sumico-gps/`). Regras e instruções em `mobile/README.md`.

- O servidor tira uma "fotografia" de cada radar (escrita uma só vez, `HSETNX`), por isso todos vêem o
  mesmo radar e ninguém recebe posições que não deve.
- Capturas validadas pela distância real (haversine) somada à precisão do GPS, com posições recentes.
- O APK é compilado pelo GitHub Actions (`.github/workflows/android-apk.yml`) e publicado na release
  `sumico-android`.
- A API do GPS fica fora da senha opcional (`APP_PASSWORD`) porque é chamada pela app.

## Modos offline (app móvel)
- **Treino com drones** (`mobile/src/solo.ts`): simulação local de 1–4 drones em metros reais à volta do
  jogador (patrulha → investiga a última posição do radar → persegue 15 s ao ver-te a 30 m → recarrega 20 s).
  Afinámos as velocidades com simulações: quem fica parado é apanhado; quem foge com cabeça escapa em campo
  aberto. Nas ruas, com esquinas e prédios, os drones (que voam em linha recta) ficam mais perigosos.
- **Jogo rápido na cidade**: o mesmo motor de canvas da versão web, embebido na app.
- **Mapa sem rede**: grelha + escala + aviso quando os mosaicos não carregam.

## Próximos passos possíveis
Modo com GPS real do telemóvel (`navigator.geolocation.watchPosition`) sobre um mapa real, e WebSockets
em vez de polling se o número de jogadores crescer.
