# Análise: trakd — Track IDs & DJ Sets

Estudo do app original para entender **o que ele faz e como provavelmente foi feito**, antes de
reconstruir do nosso jeito (o **DropID**, em `/dropid`). Fontes: páginas da App Store e do Google Play
e o site `trakthat.app` (descrições do próprio desenvolvedor; não achei análises independentes).
As lojas e o site não abrem na rede deste ambiente, então os detalhes vêm dos resumos da busca.

## O que o app faz

| Função do trakd | O que é | Como provavelmente funciona |
|---|---|---|
| **Identificar** (botão grande) | Nomeia a faixa tocando perto, inclusive IDs não lançados | Grava ~10 s do microfone e manda a "impressão digital" do áudio para um serviço de fingerprint. Consulta **primeiro uma base própria** de IDs não lançados (house, tech house, techno, UK garage, afro house) e depois o catálogo comercial (ACRCloud / AudD / Shazam-like) |
| **Gravar set inteiro** | Celular no bolso; no fim, tracklist com tempos | Uma sessão de gravação que tira uma amostra a cada intervalo, identifica cada uma e guarda o tempo desde o início. Faixas iguais seguidas viram uma só |
| **Importar link** | Colar YouTube / SoundCloud / Mixcloud e receber o tracklist | Lê a descrição e **varre os comentários** atrás de padrões "12:30 Artista - Título"; junta citações iguais e usa likes como peso |
| **Tracklists da comunidade** | Usuários adicionam IDs com tempo | Cada momento do set tem candidatos; a comunidade vota; pontos e recompensas para quem contribui |
| **Seguir DJs** | Alerta quando sai set novo ou quando um ID é lançado | Lista de DJs seguidos + notificações push |
| **Crate / exportar** | Guardar faixas e mandar para Spotify, Apple Music, SoundCloud | OAuth das plataformas para criar playlist |
| **Ask trakd** | Chat: "qual o ID em 1:02:30?", "isso já saiu?" | Assistente que consulta a base de sets + busca |
| **Widget / Control Center** | Identificar por cima de outros apps | Recurso nativo do iOS (App Intents) |
| **Planos** | Grátis com compras no app (Pro / Unlimited) | Limite de identificações/gravações no grátis |

O site `trakthat.app` tem páginas públicas por DJ (`/dj/<nome>`) e uma lista de tracklists — SEO para
quem busca "tracklist do set X" e porta de entrada para o app.

### A grande sacada
O diferencial não é o reconhecimento em si (qualquer serviço de fingerprint faz isso), e sim **a base de
IDs não lançados** + **ler o que a comunidade já escreve nos comentários**. A maior parte dos
tracklists de sets já existe espalhada em comentários "ID at 45:20?" — o app só organiza, vota e
transforma em lista.

## Como reconstruímos (DropID)

| Peça | trakd (estimado) | DropID |
|---|---|---|
| App | Nativo iOS/Android | Web app (Next.js) mobile-first, abre no celular, sem loja |
| Microfone | API nativa | `MediaRecorder` do navegador, sem cancelamento de eco/ruído |
| Fingerprint | Base própria + serviço comercial | **ACRCloud**: catálogo comercial + bucket próprio de IDs não lançados, alimentado pelo app (ou AudD; sem chave, modo demonstração) |
| Set inteiro | Gravação em segundo plano | Amostra de 10 s a cada 45 s–3 min + Wake Lock (a aba precisa ficar aberta) |
| Importar | YouTube/SoundCloud/Mixcloud | YouTube Data API (descrição + 300 comentários, likes = votos), API pública do Mixcloud, texto colado para SoundCloud/qualquer outro |
| Comunidade | Servidor compartilhado | Votos, sugestões de ID e pontos **locais** (localStorage) — trocar por um banco para virar comunidade de verdade |
| Seguir DJs | Push | Filtro "só quem eu sigo" |
| Exportar | OAuth Spotify/Apple | Links de busca por plataforma + CSV/TXT (importável via Soundiiz/TuneMyMusic) |
| Assistente | Ask trakd | Claude com pesquisa na web, lendo seus sets e seu crate |

### Próximos passos possíveis
1. Banco compartilhado (Supabase/Postgres) para sets, votos e pontos entre usuários.
2. ~~Base própria de IDs não lançados~~ — feito com o bucket do ACRCloud. Falta moderação de quem pode enviar.
3. Login com Spotify e criação de playlist direto do crate.
4. Páginas públicas por DJ/set para SEO, como o `trakthat.app`.
5. PWA instalável + notificações quando um DJ seguido tiver set novo.
