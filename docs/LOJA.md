# Loja e checkout

| Página | Endereço |
|---|---|
| Loja | `/` |
| Checkout de um artigo (link para o Instagram) | `/checkout?item=bone-01` ou `/checkout?item=tshirt-01&size=M` |
| Regresso do pagamento | `/checkout/obrigado` |

## 1. Pôr a tua marca

Edita `src/lib/store/config.ts`: nome, logótipo, artigos, preços, tamanhos, esgotados e custos de entrega.
A letra dos títulos e artigos está em `src/fonts/nightraid.woff2` e é gerada por `scripts/build-nightraid-font.py`.
Põe as imagens em `public/loja/`. Os artigos incluídos são exemplos: troca-os antes de publicar.

## 2. Ligar o PaySuite

Precisas de uma conta **empresarial**; as pessoais não têm API.

1. No painel do PaySuite, em *Settings > API Access*, cria o token → `PAYSUITE_TOKEN`.
2. Copia o segredo dos webhooks → `PAYSUITE_WEBHOOK_SECRET`.
3. Define `SITE_URL` com o endereço público do site.

Enquanto faltar o token ou o segredo, o checkout mostra "pagamento temporariamente indisponível" e o botão fica desligado.

## 3. Receber as encomendas

Num servidor próprio, sem mais nada, ficam em `data/orders.jsonl`. Com Docker, monta um volume em `/app/data`.
**Na Vercel** é preciso `ORDERS_WEBHOOK_URL`. Podes usar uma folha do Google:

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

Envia só as encomendas com estado **PAGO** (ou, no ficheiro, com um registo `payment.success` da mesma referência).

## Notas

- O preço é sempre calculado no servidor.
- Não há contagem de stock: marca `soldOut: true` quando um artigo acabar.
- `APP_PASSWORD` protege o analisador (`/analisador`), mas não a loja. Sem ela, qualquer pessoa pode abri-lo.
