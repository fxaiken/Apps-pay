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

## Online sem servidor
Não é preciso configurar nada. O telemóvel de quem **cria a sala** faz de árbitro: corre a mesma
lógica do servidor web (`src/lib/sumico-gps/rooms.ts`, via `src/local-server.ts`). Os outros telemóveis
falam com ele pela internet através de brokers MQTT públicos e gratuitos (`src/net.ts`), quatro ao mesmo
tempo para a partida não depender de um só.

- O código da sala tem 6 caracteres. As mensagens vão cifradas (AES-GCM) com uma chave tirada do
  código, e o tópico é um resumo do código: quem espreitar o broker não vê posições nem nomes.
- Se o anfitrião fechar a app, a sala é guardada no telemóvel e retoma quando ele a abrir.
- Se o anfitrião **sair** da sala, ela fecha para todos.

Servidor próprio (opcional): em "Ligação ✎", no ecrã de entrada, podes pôr o endereço de um site com
este projeto (Render: `render.yaml`; Vercel + Upstash). Aí a sala vive no servidor em vez de no telemóvel.

## Teste automático no emulador
A cada alteração, o GitHub Actions instala o APK num emulador Android. A app cria uma sala e um
segundo jogador, num browser, entra pela internet. Joga-se uma partida inteira, incluindo o ecrã do
anfitrião desligado durante 30 s, e no fim procura-se crashes no registo do Android
(`e2e/android.mjs`). As capturas ficam na release **sumico-teste**.

## Desenvolvimento
```bash
cd mobile
npm install
VITE_SERVER_URL=http://localhost:3000 npm run dev   # no browser, com o GPS do browser
npx cap sync android && npx cap open android        # Android Studio (Node 24+)
```

## Versão web
A app também corre no browser, sem instalar nada:
**https://raw.githack.com/fxaiken/Apps-pay/claude/admiring-euler-2yf8pw/sumico-web/index.html**
(quando o código passar para o `master`, troca `claude/admiring-euler-2yf8pw` por `master` no link).

- A pasta `sumico-web/` é a app compilada (`cd mobile && npm run build:web`); o raw.githack.com serve-a
  directamente deste repositório público. O workflow `web.yml` confirma que está actualizada e testa a
  versão publicada: ligação online e uma sala com dois browsers.
- Joga online com quem tem a app Android ou iPhone (é o mesmo jogo, a mesma ligação).
- Instala-se no ecrã principal e abre sem internet (modos offline).
- Limite do browser: o GPS pára com o ecrã desligado, por isso a app mantém o ecrã ligado na partida.
- Alternativa oficial: GitHub Pages (`pages.yml`), depois de o activar em Settings → Pages.

## iPhone
Não há loja de apps grátis para iPhone: a Apple só deixa publicar na App Store com a conta
**Apple Developer (99 USD/ano)**, mesmo para apps gratuitas. Há três caminhos, do mais barato ao oficial:

1. **Versão web, grátis e já**: `.github/workflows/pages.yml` publica a app no GitHub Pages. No iPhone,
   abre o endereço no Safari → Partilhar → **Adicionar ao ecrã principal**. Fica com ícone, abre em ecrã
   inteiro, joga online com quem tem Android e os modos offline funcionam sem rede. Limite: o Safari não
   dá GPS com o ecrã desligado, por isso a app mantém o ecrã ligado durante a partida.
   Activar uma vez: Settings → Pages → Source: **GitHub Actions** (e o código tem de estar no `master`).
2. **App iOS a sério, sem pagar**: `.github/workflows/ios.yml` compila num Mac do GitHub e publica
   `Sumico-iPhone-sem-assinatura.ipa` na release **sumico-ios**. Instala-se com o **Sideloadly** ou o
   **AltStore** num computador, com o teu Apple ID normal. Limite da Apple: dura 7 dias, depois reinstala-se.
3. **App Store / TestFlight (oficial)**: com a conta Apple Developer, cria a app no App Store Connect
   (bundle ID `app.sumico.gps`), uma chave de API (Users and Access → Integrations → Keys, papel Admin)
   e põe estes segredos no repositório (Settings → Secrets and variables → Actions):
   `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (conteúdo do ficheiro .p8).
   A partir daí, cada alteração é assinada e enviada sozinha para o TestFlight; da lá submetes para a App Store.

O projecto iOS está em `ios/` (Capacitor, Swift Package Manager): localização em segundo plano
(`UIBackgroundModes: location`), textos de permissão em português, ícone sem transparência, links
`sumico://sala/CÓDIGO`. A cada alteração, o workflow testa a app no simulador de iPhone: abre-a e corre o
diagnóstico da ligação (cifra + brokers + ida e volta pela internet).
