import { Factory, MessageCircle, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { garmentById } from "./garments";
import { t } from "./i18n";
import { shareFiles, whatsapp } from "./native";
import { orderLines, parseOrder, printPack } from "./production";
import { drop, getState, put, setSettings, uid, useStore } from "./store";
import type { Address, Order, OrderStatus, Product, Project } from "./types";
import { AssetImg, Confirm, Empty, Field, Page, Sheet, Tabs, toast } from "./ui";
import { currentBrand, day, estimateCost, money, orderRef } from "./util";

export const STATUS: [OrderStatus, string, string][] = [["new", "Novo", "New"], ["processing", "Em preparação", "Processing"], ["production", "Em produção", "In production"], ["shipping", "A caminho", "Shipping"], ["delivered", "Entregue", "Delivered"], ["cancelled", "Cancelado", "Cancelled"]];
export const statusName = (s: OrderStatus) => { const x = STATUS.find((i) => i[0] === s)!; return t(x[1], x[2]); };

function AddressFields({ a, set }: { a: Address; set: (a: Address) => void }) {
  const f = (k: keyof Address, l: string, type = "text") => <Field label={l}><input type={type} value={a[k]} onChange={(e) => set({ ...a, [k]: e.target.value })} /></Field>;
  return <>{f("name", t("Nome", "Name"))}{f("phone", t("Telefone", "Phone"), "tel")}{f("street", t("Morada", "Address"))}<div className="row2">{f("city", t("Cidade", "City"))}{f("country", t("País", "Country"))}</div></>;
}
const Qty = ({ v, set }: { v: number; set: (n: number) => void }) => <div className="qty"><button aria-label="-" onClick={() => set(Math.max(1, v - 1))}>−</button><b>{v}</b><button aria-label="+" onClick={() => set(Math.min(99, v + 1))}>+</button></div>;

export function Orders() {
  const { orders, products, settings } = useStore((s) => s);
  const [tab, setTab] = useState<"sale" | "sample">("sale"), [id, setId] = useState(""), [add, setAdd] = useState(false);
  const list = orders.filter((o) => o.kind === tab).sort((a, b) => b.created - a.created), n = (k: string) => orders.filter((o) => o.kind === k).length, cur = orders.find((o) => o.id === id);
  const groups = new Map<string, Order[]>(); for (const o of list) { const d = day(o.created); groups.set(d, [...(groups.get(d) ?? []), o]); }
  void settings;
  return (
    <Page title={t("Encomendas", "Orders")} action={<button className="icon" aria-label={t("Registar pedido", "Add order")} onClick={() => setAdd(true)}><Plus /></button>}>
      <Tabs value={tab} onChange={setTab} items={[["sale", `${t("Vendas", "Sales")} · ${n("sale")}`], ["sample", `${t("Amostras", "Samples")} · ${n("sample")}`]]} />
      {!list.length && (tab === "sale" ? <Empty title={t("Nenhum pedido por agora", "No orders yet")} text={t("Quando um cliente te escrever a partir da loja, copia a mensagem e regista-a aqui.", "When a customer messages you from the store, copy the message and add it here.")}><button className="btn main" onClick={() => setAdd(true)}>{t("Registar pedido", "Add order")}</button></Empty> : <Empty title={t("Vê a peça antes de a vender", "See it before you sell it")} text={t("Na Galeria, abre um design e toca em Encomendar amostra.", "In the Gallery, open a design and tap Order a sample.")} />)}
      {[...groups].map(([d, os]) => <section key={d}><h2 className="sub">{d} · {os.length}</h2>{os.map((o) => <button key={o.id} className="order" onClick={() => setId(o.id)}><AssetImg id={o.image} className="mini big" /><span className="grow"><b>{o.title}</b><small>{o.size} · {o.qty} {o.qty === 1 ? t("peça", "item") : t("peças", "items")}</small><span className={`st ${o.status}`}>{statusName(o.status)}</span></span><span className="right"><b>{money((o.kind === "sale" ? o.price : o.cost) * o.qty)}</b><small>{o.ref}</small></span></button>)}</section>)}
      {cur && <OrderSheet o={cur} onClose={() => setId("")} />}
      {add && <AddOrder products={products} onClose={() => setAdd(false)} />}
    </Page>
  );
}

function OrderSheet({ o, onClose }: { o: Order; onClose: () => void }) {
  const [busy, setBusy] = useState(false), project = getState().projects.find((p) => p.id === o.project), step = STATUS.findIndex((s) => s[0] === o.status);
  const produce = async () => { if (!project) return toast(t("O design deste pedido foi apagado.", "This order's design was deleted.")); setBusy(true); try { const k = await printPack(project, orderLines(o)); await shareFiles(k.files, k.text); if (o.status === "new") put("orders", { ...o, status: "processing" }); } catch { toast(t("Não foi possível preparar os ficheiros.", "Could not prepare the files.")); } setBusy(false); };
  return <Sheet tall title={`${t("Pedido", "Order")} ${o.ref}`} onClose={onClose}>
    <div className="order flat"><AssetImg id={o.image} className="mini big" /><span className="grow"><b>{o.title}</b><small>{o.size} · {o.qty} ×</small></span><b>{money((o.kind === "sale" ? o.price : o.cost) * o.qty)}</b></div>
    <h3 className="sub">{t("Estado", "Status")}</h3><ol className="track">{STATUS.map(([k, a, b], i) => <li key={k} className={o.status === k ? "now" : i < step && o.status !== "cancelled" ? "past" : ""}><button aria-pressed={o.status === k} onClick={() => put("orders", { ...o, status: k })}>{t(a, b)}</button></li>)}</ol>
    <Field label={t("Número de seguimento", "Tracking number")}><input value={o.tracking} onChange={(e) => put("orders", { ...o, tracking: e.target.value })} /></Field>
    <h3 className="sub">{t("Entrega", "Delivery")}</h3><p className="addr">{[o.address.name, o.address.phone, o.address.street, o.address.city, o.address.country].filter(Boolean).join("\n") || t("Sem morada", "No address")}</p>
    <button className="btn main wide" disabled={busy} onClick={produce}><Factory />{busy ? t("A preparar…", "Preparing…") : t("Enviar para a gráfica", "Send to printer")}</button>
    {o.kind === "sale" && o.address.phone && <button className="btn wide" onClick={() => whatsapp(o.address.phone, `${t("Olá", "Hi")} ${o.address.name}! ${t("O teu pedido", "Your order")} ${o.ref} (${o.title}): ${statusName(o.status).toLowerCase()}.${o.tracking ? ` ${t("Seguimento", "Tracking")}: ${o.tracking}` : ""}`)}><MessageCircle />{t("Avisar o cliente", "Update the customer")}</button>}
    <Confirm className="btn danger wide" onYes={() => { drop("orders", o.id); onClose(); }}><Trash2 />{t("Apagar pedido", "Delete order")}</Confirm></Sheet>;
}

const NOBODY: Address = { name: "", phone: "", street: "", city: "", country: "" };
function AddOrder({ products, onClose }: { products: Product[]; onClose: () => void }) {
  const [msg, setMsg] = useState(""), [pid, setPid] = useState(products[0]?.id ?? ""), [size, setSize] = useState(products[0]?.sizes[0] ?? ""), [qty, setQty] = useState(1), [a, setA] = useState(NOBODY);
  const p = products.find((x) => x.id === pid);
  const read = (m: string) => { setMsg(m); const o = parseOrder(m); if (!o) return; const f = products.find((x) => x.id === o.product); if (!f) return toast(t("Este pedido é de um produto que já não existe.", "This order is for a product that no longer exists.")); setPid(f.id); setSize(f.sizes.includes(o.size) ? o.size : f.sizes[0]); setQty(o.qty); setA({ ...NOBODY, name: o.name, street: o.street }); toast(t("Pedido lido. Confirma e guarda.", "Order read. Check it and save.")); };
  if (!p) return <Sheet title={t("Registar pedido", "Add order")} onClose={onClose}><p>{t("Cria primeiro um produto no separador Marca.", "Create a product first in the Brand tab.")}</p></Sheet>;
  return <Sheet tall title={t("Registar pedido", "Add order")} onClose={onClose}>
    <Field label={t("Mensagem do cliente", "Customer message")} hint={t("Cola a mensagem do WhatsApp e eu preencho o resto.", "Paste the WhatsApp message and the rest fills itself in.")}><textarea rows={3} value={msg} onChange={(e) => read(e.target.value)} /></Field>
    <Field label={t("Produto", "Product")}><select value={pid} onChange={(e) => { setPid(e.target.value); setSize(products.find((x) => x.id === e.target.value)!.sizes[0]); }}>{products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
    <div className="row2"><Field label={t("Tamanho", "Size")}><select value={size} onChange={(e) => setSize(e.target.value)}>{p.sizes.map((s) => <option key={s}>{s}</option>)}</select></Field><Field label={t("Quantidade", "Quantity")}><Qty v={qty} set={setQty} /></Field></div>
    <AddressFields a={a} set={setA} />
    <button className="btn main wide" onClick={() => { put("orders", { id: uid(), ref: orderRef(), kind: "sale", brand: p.brand, product: p.id, project: p.project, title: p.name, size, qty, price: p.price, cost: p.cost, status: "new", created: Date.now(), image: p.images[0] ?? "", address: a, note: "", tracking: "" }); onClose(); }}>{t("Guardar pedido", "Save order")} · {money(p.price * qty)}</button></Sheet>;
}

/** Encomendar uma amostra para si: os ficheiros seguem para a gráfica que o utilizador escolher. */
export function SampleSheet({ p, onClose }: { p: Project; onClose: (done: boolean) => void }) {
  const sizes = garmentById(p.garment).sizes, [size, setSize] = useState(sizes[Math.min(1, sizes.length - 1)]), [qty, setQty] = useState(1), [a, setA] = useState(getState().settings.address), [cost, setCost] = useState(estimateCost(p)), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const o: Order = { id: uid(), ref: orderRef(), kind: "sample", brand: currentBrand()?.id ?? "", product: "", project: p.id, title: p.name, size, qty, price: 0, cost, status: "new", created: Date.now(), image: p.thumb, address: a, note, tracking: "" };
    put("orders", o); setSettings({ address: a });
    try { const k = await printPack(p, orderLines(o)); await shareFiles(k.files, k.text); } catch { toast(t("A amostra ficou registada, mas os ficheiros falharam. Tenta de novo em Encomendas.", "Sample saved, but the files failed. Try again from Orders.")); }
    onClose(true);
  };
  return <Sheet tall title={t("Encomendar amostra", "Order a sample")} onClose={() => onClose(false)}>
    <div className="order flat"><AssetImg id={p.thumb} className="mini big" /><span className="grow"><b>{p.name}</b><small>{t("Escolhes a gráfica no passo seguinte", "You choose the printer in the next step")}</small></span></div>
    <Field label={t("Tamanho", "Size")}><div className="chips">{sizes.map((s) => <button key={s} aria-pressed={s === size} onClick={() => setSize(s)}>{s}</button>)}</div></Field>
    <div className="row2"><Field label={t("Quantidade", "Quantity")}><Qty v={qty} set={setQty} /></Field><Field label={t("Preço por peça", "Price per item")} hint={t("Estimativa", "Estimate")}><input type="number" value={cost} onChange={(e) => setCost(Math.max(0, +e.target.value))} /></Field></div>
    <AddressFields a={a} set={setA} /><Field label={t("Nota para a gráfica", "Note to printer")}><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    <button className="btn main wide" disabled={busy || !a.name.trim() || !a.street.trim()} onClick={go}>{busy ? t("A preparar os ficheiros…", "Preparing files…") : `${t("Enviar para a gráfica", "Send to printer")} · ${money(cost * qty)}`}</button></Sheet>;
}
