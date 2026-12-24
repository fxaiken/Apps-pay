import { ActionForm } from "@/components/site/form";
import { requireStaff } from "@/lib/store/auth";
import { allDocs, stockKey } from "@/lib/store/content";
import { rows } from "@/lib/store/db";
import { pick } from "@/lib/store/i18n";
import { saveStock } from "../../actions";

export default async function InventoryPage() {
  await requireStaff("content");
  const [docs, list] = await Promise.all([allDocs(), rows("SELECT key,qty FROM stock")]);
  const stock = new Map(list.map((r) => [String(r.key), Number(r.qty)]));
  return (
    <>
      <h1>Inventário</h1>
      <p className="quiet my-3 max-w-2xl">Escreve as unidades de cada tamanho. O site desconta-as quando alguém compra e nunca vende abaixo de zero. Uma casa vazia não é contada: o artigo fica à venda até marcares a cor como esgotada.</p>
      <ActionForm action={saveStock} submit="Guardar stock">
        {docs.product.map((p) => (
          <fieldset key={p.id} className="box"><legend className="font-semibold">{p.name}</legend>
            {p.variants.map((v) => (
              <div key={v.sku} className="flex flex-wrap items-end gap-3 border-b border-[#e3e0d8] py-3 last:border-0">
                <span className="w-40">{pick("pt", v.name)}{v.soldOut && <><br /><strong className="text-sm">Marcada como esgotada</strong></>}</span>
                {(p.sizes.length ? p.sizes : [""]).map((size) => {
                  const key = stockKey(v.sku, size);
                  const qty = stock.get(key) ?? "";
                  return <label key={`${key}=${qty}`} className="w-20"><span className="text-sm">{size || "Único"}</span><input type="number" min={0} name={`q:${key}`} defaultValue={qty} aria-label={`${p.name}, ${pick("pt", v.name)}, ${size || "tamanho único"}`} className="field" /><input type="hidden" name={`was:${key}`} value={qty} /></label>;
                })}
              </div>
            ))}
          </fieldset>
        ))}
      </ActionForm>
    </>
  );
}
