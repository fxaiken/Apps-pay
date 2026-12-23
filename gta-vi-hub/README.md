# GTA VI Intelligence Hub

Companheiro para a história de GTA VI: mapa, missões, operações, veículos, garagem, finanças, inventário, relação, segredos, planeador, comunidade e assistente. Instala-se no telemóvel (PWA), funciona offline e está em português, inglês e espanhol.

Projeto independente de fãs, sem ligação à Rockstar Games ou à Take-Two Interactive.

## Arrancar

Precisa de Node 24.

```bash
cd gta-vi-hub
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

Produção: `npm run build && npm start`.

## Configuração

| Variável | Obrigatória | Para quê |
|---|---|---|
| `APP_ORIGIN` | Em produção | Endereço público com `https://`. Protege os formulários e ativa cookies seguros. |
| `DATA_DIR` | Em produção | Pasta persistente da base de dados SQLite e das fotos. |
| `ADMIN_SETUP_TOKEN` | Para ter administração | Código com 16 ou mais caracteres. Cria uma conta, abre Perfil, usa o código. Só funciona enquanto não houver administrador. |
| `ANTHROPIC_API_KEY` | Só para a IA | Sem ela, o assistente responde apenas com a base de dados local e não reconhece fotos. |
| `ASSISTANT_MODEL` | Não | Fixa o modelo. Vazio, usa o Opus mais recente da conta. |
| `ASSISTANT_DAILY_LIMIT`, `ASSISTANT_USER_DAILY_LIMIT` | Não | Perguntas à IA por dia, no total e por pessoa. |

Para testar a IA na tua máquina: `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`. Com o login, define também `ANTHROPIC_PROFILE=default`, porque a app só liga a IA com uma credencial indicada de forma explícita. Um servidor publicado precisa de chave.

A IA tem custo por utilização, cobrado pela Anthropic à conta da chave. As perguntas, o progresso relevante e as fotos enviadas são processados pela API da Anthropic; refere-o na política de privacidade.

## Alojamento

Um servidor Node com disco persistente (VPS, Fly.io com volume, Railway com volume ou semelhante) atrás de um proxy com HTTPS que preencha `X-Forwarded-For`. Corre **uma só instância**: a base de dados é um ficheiro e os limites de pedidos ficam em memória. A Vercel não serve como está, porque o disco é temporário e as contas perdiam-se.

Cópia de segurança: guarda a pasta `DATA_DIR` inteira.

HTTPS é obrigatório para instalar no telemóvel, usar offline e ditar por voz.

## Dados

`src/data/seed.json` tem 1 277 fichas e 298 páginas de fonte. Cada ficha tem estado, data e pelo menos uma fonte. Os factos foram escritos por palavras próprias. O que nenhuma fonte confirma aparece como "não confirmado".

As alterações feitas na administração ficam na base de dados, por cima do ficheiro, e podem ser repostas. Uma ficha nova exige fonte.

Sem dados confirmados nas fontes consultadas: duração das missões, travagem, horários de aparecimento dos veículos e coordenadas exatas. A duração pode ser cronometrada na app e a mediana aparece a partir de três jogadores.

## Licenças e autorizações

- **Mapa**: o desenho é um esquema próprio, com pinos por bairro e posição aproximada. Para um mapa detalhado é preciso autorização do autor; carrega-o em Administração, Mapa e versão, com o crédito.
- **Fotos**: nenhuma imagem do jogo vem incluída. A app mostra a ligação à fonte. Junta fotos só com autorização.
- **Sites de guias**: pede autorização antes de um uso comercial. A GTABase, por exemplo, não permite republicar uma parte substancial da sua base de veículos.
- **YouTube, TikTok, Instagram, X, Reddit**: a app só abre ligações para vídeos. Importar conteúdo exige as APIs oficiais, com chave e aprovação de cada plataforma.
- **Email**: não há envio de emails. A recuperação de conta é uma ligação criada por um administrador.

## Testes

```bash
npm run check        # lint, tipos, testes de dados e lógica, build
npm run test:e2e     # browser, depois da build; precisa do Playwright com Chromium
```

Os testes de browser usam um servidor de IA simulado, sem gastar créditos.

## Estrutura

```
src/data        fichas, bairros e desenho do mapa
src/lib         lógica pura: progresso, pesquisa, finanças, planeador, assistente local
src/server      base de dados, contas, conteúdos, IA
src/app         páginas e API
src/components  interface e sincronização
tests           unitários e browser
```

## Versão alojada no Claude

`npm run build:hosted` gera `hosted/dist`, a mesma app como página privada do Claude, sem servidor nem chave de API. O progresso fica na base privada da conta (`db`, `user`), o assistente usa o Claude de quem abre a página (`sample`) e a voz e as cópias usam `speech` e `downloads`. Não inclui comunidade, contas próprias, administração nem modo offline. `npm run test:hosted` testa-a com uma imitação dessas funções.

## Railway

Cria o serviço a partir deste repositório com a pasta raiz `/gta-vi-hub` (usa o `Dockerfile` e o `railway.json` daqui), junta um volume e gera o domínio público. `APP_ORIGIN` e `DATA_DIR` saem do domínio e do volume, por isso só tens de definir `ADMIN_SETUP_TOKEN` e, se quiseres IA, `ANTHROPIC_API_KEY`. Usa uma só réplica: a base de dados é um ficheiro no volume.
