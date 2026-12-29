# NIGHTRAID: guia do site

| Página | Endereço |
|---|---|
| Site público | `/` (inglês em `/en`) |
| Painel | `/admin` |
| Checkout direto (link para o Instagram) | `/checkout?item=bone-01` ou `/checkout?item=tshirt-01&size=M` |
| Analisador de Instagram | `/analisador` |

Todas as variáveis estão descritas em `.env.example`. Nunca as escrevas no código.

## 1. Pôr online

**Recomendado: Railway.** Liga o repositório, junta um *Volume* em `/app/data` e gera um domínio com a porta 3000. O `Dockerfile` trata do resto: a base de dados fica no volume, o endereço é detetado e as tarefas automáticas correm sozinhas. Ativa as cópias de segurança do volume (*Backups*).

1. **Base de dados.** Num servidor próprio (ou Docker) não é preciso nada: fica em `data/nightraid.db`. Faz cópias dessa pasta. Na Vercel, cria uma base libSQL (por exemplo na Turso) e define `DATABASE_URL` e `DATABASE_AUTH_TOKEN`. Sem ela, o site abre só para ver: não há contas nem painel.
2. **Dono do painel.** Define `ADMIN_EMAIL` e `ADMIN_PASSWORD`. Mudar a senha termina as sessões abertas.
3. **Endereço.** Define `SITE_URL`, sem barra no fim.

O conteúdo inicial (`src/lib/store/seed.ts`) entra na base de dados uma única vez. Depois manda o painel.

## 2. Pagamentos (PaySuite)

Precisas de uma conta **empresarial**; as pessoais não têm API.

1. Em *Settings > API Access*, cria o token e guarda-o em `PAYSUITE_TOKEN`.
2. Copia o segredo dos webhooks para `PAYSUITE_WEBHOOK_SECRET`.

Sem as duas, o checkout diz que o pagamento está indisponível e o botão fica desligado. Uma encomenda só passa a **Paga** com a confirmação do PaySuite. Se o valor recebido for menor, fica **Valor a verificar**. Os reembolsos fazem-se no PaySuite; o painel só os regista.

Os métodos (cartões, M-Pesa, e-Mola) são os que a tua conta PaySuite tiver ativos. Apple Pay e Google Pay dependem do fornecedor de pagamentos. A cobrança é sempre em meticais; EUR e USD são indicativos.

## 3. Outras ligações

| Para quê | Variáveis | Sem elas |
|---|---|---|
| Compras pelo Instagram | Painel: **Definições → Instagram** | Só é usado enquanto não houver PaySuite: comprar abre o perfil com o pedido copiado. A encomenda não fica no painel e o stock desce à mão |
| Emails: resposta a quem se inscreve, confirmações, senha esquecida, avisos | `BREVO_API_KEY` (sem domínio próprio) ou `RESEND_API_KEY` (com domínio verificado), e `MAIL_FROM` | Nada é enviado; respondes pelo teu email |
| Entrar com Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | O botão não aparece |
| Assistente de compras | `ANTHROPIC_API_KEY` | O assistente não aparece; a pesquisa funciona na mesma |
| Tarefas automáticas na Vercel | `CRON_SECRET` | Não há lembretes de carrinho nem avisos de lançamento |

**Google:** o endereço de retorno autorizado é `<SITE_URL>/api/auth/google/callback`.

**Tarefas automáticas:** na Railway ou em Docker correm sozinhas de hora a hora, sem configurar nada. Noutros sítios, chama `/api/cron` de hora a hora com o cabeçalho `Authorization: Bearer <CRON_SECRET>`. Na Vercel, cria um Cron Job (o plano gratuito só permite uma vez por dia).

## 4. Usar o painel

- **Lançar um episódio:** cria os artigos, junta-os ao episódio e define data e hora (hora de Maputo). O episódio abre sozinho e até lá ninguém pode comprar esses artigos. *Acesso antecipado* abre mais cedo para quem tem conta.
- **Blackout:** Definições > MODO BLACKOUT. A página inicial fica só com o logótipo, a contagem e a inscrição, e volta sozinha na hora marcada com o episódio que escolheres.
- **Stock:** Inventário. Uma casa vazia não é contada; `0` esgota o tamanho. O stock fica reservado durante duas horas enquanto o cliente paga.
- **Vender noutro país:** cria um destino em Entregas com o código do país (PT, ZA).
- **Vídeos:** aloja o ficheiro fora do site e cola o endereço `https://…mp4`.
- **Equipa:** cada pessoa tem a sua conta e só vê as áreas que lhe deres.

## 5. Folha do Google (opcional)

Se já usavas a folha, continua a funcionar com o mesmo código. As novas encomendas podem trazer vários artigos na mesma linha.

1. Cria uma folha em <https://sheets.new> e abre **Extensões → Apps Script**.
2. Cola o código abaixo e escolhe **Implementar → Nova implementação → App Web**, *Executar como: eu*, *Acesso: qualquer pessoa*.
3. Copia o endereço para `ORDERS_WEBHOOK_URL`. Não o partilhes: quem o tiver consegue escrever na folha.

```js
const COLS = ["reference", "createdAt", "itemName", "size", "total", "firstName", "lastName", "phone",
  "email", "address", "address2", "city", "province", "postalCode", "notes", "paymentId"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(["ESTADO", ...COLS]);
    if (d.event === "order.created") {
      // O apóstrofo impede que texto do cliente seja lido como fórmula.
      const cell = (v) => typeof v === "number" ? v : v ? "'" + v : "";
      sheet.appendRow(["POR PAGAR", ...COLS.map((c) => cell(d[c]))]);
    } else {
      const refs = sheet.getRange(1, 2, sheet.getLastRow(), 1).getValues().flat();
      const row = refs.indexOf(d.reference) + 1;
      if (!row) throw new Error("Encomenda não encontrada");
      const state = sheet.getRange(row, 1);
      if (d.event === "payment.success") state.setValue("PAGO");
      else if (state.getValue() !== "PAGO") state.setValue("FALHOU");
    }
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
```

## Notas

- O preço, os portes, os descontos e o stock são sempre calculados no servidor.
- A letra dos nomes está em `src/fonts/nightraid.woff2` e é gerada por `scripts/build-nightraid-font.py`.
- `APP_PASSWORD` protege só o analisador. Sem ela, qualquer pessoa pode abri-lo.
