# Sumiço GPS — app móvel

Esconde-esconde no mundo real: GPS verdadeiro, mapa real e jogadores na rua. Feita com
React + Vite + Leaflet e empacotada para Android (e, mais tarde, iOS) com Capacitor.
O servidor do jogo é a API `/api/sumico-gps` do projeto Next.js na raiz.

## Modos de jogo (menu inicial)
| Modo | Internet | GPS | O que é |
|---|---|---|---|
| **Jogar com amigos** | sim | sim | Partida a sério na rua, por código de sala (descrito abaixo). |
| **Treino com drones** | **não** | sim | Sozinho: drones caçadores virtuais saem do centro da zona e procuram-te pelas ruas. Radar, zona que encolhe, disfarce, perseguições e recorde. Tudo corre no telemóvel (`src/solo.ts`). |
| **Jogo rápido na cidade** | **não** | não | O jogo de canvas da versão web (cidade desenhada, caçadores com IA), com joystick por toque. Reutiliza `src/components/sumico/engine.ts` e `render.ts` da raiz. |

Sem internet, o mapa mostra uma grelha, a escala e um aviso em vez das ruas; as posições continuam certas.
Com o ecrã desligado, os avisos (radar, caçador perto, fim) chegam como notificações e vibração.

## Como funciona uma partida online
1. Alguém cria uma sala e partilha o código de 4 letras; os outros entram com o código.
2. O anfitrião escolhe o tamanho da zona (250 m – 2 km), a duração, o tempo para se esconderem,
   o intervalo do radar e o número de caçadores. A zona fica centrada onde o anfitrião está.
3. Os papéis são sorteados. Os caçadores esperam (de olhos fechados) enquanto os fugitivos se escondem.
4. A cada radar, os caçadores vêem a **zona aproximada** (±60 m) de cada fugitivo e os fugitivos
   vêem onde estão os caçadores. O disfarce (1 por partida) salta um radar.
5. A zona encolhe; quem estiver fora aparece **ao vivo** no mapa dos caçadores.
6. Quando um caçador chega a ~25 m (tendo em conta a precisão do GPS), aparece o botão **Apanhar**.
   O fugitivo também pode carregar em **Fui apanhado**. O telemóvel vibra quando um caçador está a < 100 m.

O GPS continua a funcionar com o ecrã desligado (com uma notificação fixa) enquanto estiveres numa sala.

## Obter o APK
Cada alteração em `mobile/` faz o GitHub Actions compilar o APK e publicá-lo na release
**sumico-android** (Releases do repositório). Abre essa página no telemóvel, descarrega
`sumico.apk` e instala.

O APK é assinado com uma chave de *debug* fixa (`android/app/sumico-debug.keystore`, senha `android`),
para que cada versão nova se instale por cima da anterior. **Não serve para a Play Store** — para isso
cria uma chave de release e guarda-a como segredo, nunca no repositório.

## Servidor (só para o modo online)
O mais simples é o Render, num clique (plano gratuito, salas em memória):

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/fxaiken/Apps-pay)

Usa o `render.yaml` da raiz (Docker). O endereço fica `https://sumico-xxxx.onrender.com`. No plano gratuito
o servidor adormece após 15 min sem uso; o primeiro pedido acorda-o em ~1 min.

Alternativa: Vercel + Redis Upstash (Marketplace da Vercel), ver `docs/research/sumico/README.md`.

A app precisa do endereço do site onde está o projeto Next.js (ex.: `https://o-teu-site.vercel.app`):
- **na compilação**: variável do repositório `SUMICO_SERVER_URL` (Settings → Secrets and variables →
  Actions → Variables) — fica como valor por omissão em todos os APKs seguintes;
- **na app**: no ecrã inicial, em baixo, "Servidor ✎".

Na Vercel, liga um Redis (Upstash) — ver `docs/research/sumico/README.md`.

## Desenvolvimento
```bash
cd mobile
npm install
VITE_SERVER_URL=http://localhost:3000 npm run dev   # no browser, com o GPS do browser
npx cap sync android && npx cap open android        # Android Studio (Node 24+)
```

## iOS (próximo passo)
O código é o mesmo. Falta: `npx cap add ios`, as chaves de localização no `Info.plist`
(`NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`,
`UIBackgroundModes: location`) e compilar num Mac com Xcode. Para instalar em iPhones é preciso uma
conta Apple Developer (99 €/ano) e distribuir por TestFlight.
