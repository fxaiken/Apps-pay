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

## Próximos passos possíveis
Multijogador real com lobby por código (WebSocket) e um modo com GPS do telemóvel
(`navigator.geolocation.watchPosition`) sobre um mapa real.
