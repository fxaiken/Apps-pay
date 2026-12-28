import { Check, ChevronDown, Copy, Eye, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { garmentById } from "./garments";
import { getLang, t } from "./i18n";
import { saveFile, shareFiles, shareText } from "./native";
import { firstImages } from "./Photo";
import { storeHtml } from "./production";
import { drop, getAsset, getState, put, setSettings, uid, useStore } from "./store";
import type { Brand, Order, Product, Project } from "./types";
import { AssetImg, Confirm, Empty, Field, FileButton, Page, Sheet, toast } from "./ui";
import { currentBrand, estimateCost, importImage, money, slug } from "./util";

const DAY = 86400000;
type Metric = "revenue" | "orders" | "profit";
const valueOf: Record<Metric, (o: Order) => number> = { revenue: (o) => o.price * o.qty, orders: () => 1, profit: (o) => (o.price - o.cost) * o.qty };

export function Insights({ orders, products }: { orders: Order[]; products: Product[] }) {
  const [days, setDays] = useState(30), [metric, setMetric] = useState<Metric>("revenue"), [at, setAt] = useState(-1), [table, setTable] = useState(false);
  const { series, total, prev, best } = useMemo(() => {
    const end = new Date(); end.setHours(24, 0, 0, 0); const to = end.getTime(), from = to - days * DAY, f = valueOf[metric], n = days === 7 ? 7 : days === 30 ? 30 : 13, w = (days * DAY) / n;
    const s = Array.from({ length: n }, (_, i) => ({ t: from + i * w, v: 0 })); let tot = 0, before = 0; const by = new Map<string, { n: number; v: number; title: string; image: string }>();
    for (const o of orders) {
      if (o.kind !== "sale" || o.status === "cancelled") continue;
      if (o.created >= from) { const v = f(o); tot += v; s[Math.min(n - 1, Math.max(0, Math.floor((o.created - from) / w)))].v += v; const b = by.get(o.product) ?? { n: 0, v: 0, title: o.title, image: o.image }; b.n += o.qty; b.v += o.price * o.qty; by.set(o.product, b); }
      else if (o.created >= from - days * DAY) before += f(o);
    }
    return { series: s, total: tot, prev: before, best: [...by.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 5) };
  }, [orders, days, metric]);
  const fmt = (v: number) => (metric === "orders" ? String(v) : money(v)), max = Math.max(...series.map((s) => s.v), 1), date = (x: number) => new Date(x).toLocaleDateString(getLang() === "pt" ? "pt-PT" : "en-GB", { day: "numeric", month: "short" });
  const diff = prev > 0 ? Math.round(((total - prev) / prev) * 100) : null, W = 320, H = 96, bw = W / series.length;
  return (
    <section className="insights">
      <div className="ins-head"><h2 className="sub">{t("Estatísticas", "Insights")}</h2><select aria-label={t("Período", "Period")} value={days} onChange={(e) => { setDays(+e.target.value); setAt(-1); }}><option value={7}>{t("7 dias", "7 days")}</option><option value={30}>{t("30 dias", "30 days")}</option><option value={91}>{t("3 meses", "3 months")}</option></select></div>
      <div className="metrics">{([["revenue", t("Vendas", "Sales")], ["orders", t("Pedidos", "Orders")], ["profit", t("Lucro", "Profit")]] as [Metric, string][]).map(([k, n]) => <button key={k} aria-pressed={metric === k} onClick={() => { setMetric(k); setAt(-1); }}>{n}</button>)}</div>
      <p className="figure">{fmt(at >= 0 ? series[at].v : total)}</p>
      <p className="under">{at >= 0 ? date(series[at].t) : diff === null ? t("Sem período anterior para comparar", "No earlier period to compare") : `${diff > 0 ? "▲ +" : diff < 0 ? "▼ " : ""}${diff}% ${t("face ao período anterior", "vs previous period")}`}</p>
      {total > 0 && <><svg className="bars" viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={t("Evolução no período", "Trend over the period")}>
        <line x1="0" x2={W} y1={H} y2={H} className="axis" />
        {series.map((s, i) => { const h = s.v > 0 ? Math.max(3, (s.v / max) * (H - 6)) : 0, r = Math.min(4, (bw - 2) / 2, h); return <g key={i} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)} onPointerLeave={(e) => e.pointerType === "mouse" && setAt(-1)}><rect x={i * bw} width={bw} height={H} fill="transparent" />{h > 0 && <path className={at === i ? "on" : at >= 0 ? "dim" : ""} d={`M${i * bw + 1} ${H}V${H - h + r}q0 ${-r} ${r} ${-r}H${(i + 1) * bw - 1 - r}q${r} 0 ${r} ${r}V${H}Z`} />}</g>; })}
        <text x="0" y={H + 13}>{date(series[0].t)}</text><text x={W} y={H + 13} textAnchor="end">{t("hoje", "today")}</text></svg>
        <button className="link" onClick={() => setTable(!table)}>{table ? t("Esconder tabela", "Hide table") : t("Ver em tabela", "View as table")}</button>
        {table && <table><tbody>{series.filter((s) => s.v).map((s) => <tr key={s.t}><td>{date(s.t)}</td><td>{fmt(s.v)}</td></tr>)}</tbody></table>}</>}
      {best.length > 0 && <><h3 className="sub">{t("Mais vendidos", "Best-sellers")}</h3><ul className="rows">{best.map(([id, b]) => <li key={id}><AssetImg id={products.find((p) => p.id === id)?.images[0] ?? b.image} className="mini" /><span className="grow"><b>{b.title}</b><small>{b.n} {t("vendidos", "sold")}</small></span><b>{money(b.v)}</b></li>)}</ul></>}
      {!total && <p className="under">{t("Os números crescem com cada pedido que registares em Encomendas.", "Numbers grow with each order you add in Orders.")}</p>}
    </section>
  );
}

const blank = (): Brand => ({ id: uid(), name: "", tagline: "", about: "", logo: "", live: false, phone: "", accent: "#15171c" });

export function BrandScreen({ projects }: { projects: Project[] }) {
  const { brands, products, orders } = useStore((s) => s); useStore((s) => s.settings);
  const [edit, setEdit] = useState<Brand | null>(null), [sw, setSw] = useState(false), [prod, setProd] = useState<Product | null>(null), [preview, setPreview] = useState(false), [pick, setPick] = useState(false), [busy, setBusy] = useState(false);
  const b = currentBrand();
  if (!b) return <Page title={t("A tua marca", "Your brand")}><Empty title={t("Dá nome à tua marca", "Name your brand")} text={t("Junta os teus designs numa loja, define preços e recebe pedidos por WhatsApp.", "Gather your designs in a store, set prices and take orders on WhatsApp.")}><button className="btn main" onClick={() => setEdit(blank())}>{t("Criar marca", "Create brand")}</button></Empty>{edit && <BrandForm b={edit} onClose={() => setEdit(null)} />}</Page>;
  const mine = products.filter((p) => p.brand === b.id), live = mine.filter((p) => p.live);
  const share = async () => {
    if (!b.phone.replace(/\D/g, "")) { toast(t("Junta primeiro o teu número de WhatsApp.", "Add your WhatsApp number first.")); return setEdit(b); }
    if (!live.length) return toast(t("Publica pelo menos um produto.", "Publish at least one product."));
    setBusy(true); try { await shareFiles([{ name: `${slug(b.name)}.html`, blob: await storeHtml(b, live) }], `${b.name}. ${b.tagline}`); put("brands", { ...b, live: true }); } catch { toast(t("Não foi possível criar a loja.", "Could not build the store.")); } setBusy(false);
  };
  return (
    <Page title={t("A tua marca", "Your brand")}>
      <div className="brand-head"><div className="grow"><button className="brand-name" onClick={() => setSw(true)}>{b.name}<ChevronDown /></button><p>{b.tagline || t("Junta uma frase que apresente a marca", "Add a line that introduces the brand")}</p><span className={"tag" + (b.live ? " live" : "")}>{b.live ? t("Ativa", "Live") : t("Rascunho", "Draft")}</span></div><button className="logo" aria-label={t("Editar marca", "Edit brand")} onClick={() => setEdit(b)}>{b.logo ? <AssetImg id={b.logo} /> : <b>{b.name.slice(0, 2)}</b>}</button></div>
      <div className="row3"><button className="btn" onClick={() => setEdit(b)}><Pencil />{t("Editar", "Edit")}</button><button className="btn" onClick={() => setPreview(true)}><Eye />{t("Ver", "Preview")}</button><button className="btn main" disabled={busy} onClick={share}><Share2 />{busy ? "…" : t("Partilhar", "Share")}</button></div>
      <Insights orders={orders.filter((o) => o.brand === b.id)} products={mine} />
      <h2 className="sub">{mine.length} {mine.length === 1 ? t("produto", "product") : t("produtos", "products")}</h2>
      <div className="blank-grid">{mine.map((p) => <button key={p.id} onClick={() => setProd(p)}><AssetImg id={p.images[0] ?? ""} /><b>{p.name}</b><small>{money(p.price)}{p.live ? "" : ` · ${t("rascunho", "draft")}`}</small></button>)}<button className="new" onClick={() => setPick(true)}><span><Plus /></span><b>{t("Novo produto", "New product")}</b></button></div>
      {edit && <BrandForm b={edit} onClose={() => setEdit(null)} />}
      {sw && <Sheet title={t("As tuas marcas", "Your brands")} onClose={() => setSw(false)}><ul className="rows">{brands.map((x) => <li key={x.id}><button className="grow" onClick={() => { setSettings({ brand: x.id }); setSw(false); }}><b>{x.name}</b></button>{x.id === b.id && <Check />}</li>)}</ul><button className="btn wide" onClick={() => { setSw(false); setEdit(blank()); }}><Plus />{t("Outra marca", "Another brand")}</button></Sheet>}
      {pick && <Sheet tall title={t("Que design queres vender?", "Which design are you selling?")} onClose={() => setPick(false)}>{projects.length ? <div className="blank-grid">{projects.map((p) => <button key={p.id} disabled={busy} onClick={async () => { setBusy(true); const n = await newProduct(p, b); setBusy(false); setPick(false); setProd(n); }}><AssetImg id={p.thumb} /><b>{p.name}</b></button>)}</div> : <p>{t("Cria primeiro um design no separador Criar.", "Make a design first in the Create tab.")}</p>}</Sheet>}
      {prod && <ProductForm p={prod} onClose={() => setProd(null)} />}
      {preview && <Sheet tall title={t("Como o cliente vê", "What customers see")} onClose={() => setPreview(false)}><div className="shop"><h2>{b.name}</h2><p>{b.about || b.tagline}</p><div className="blank-grid">{live.map((p) => <div key={p.id}><AssetImg id={p.images[0]} /><b>{p.name}</b><small>{money(p.price)}</small></div>)}</div>{!live.length && <p>{t("Nenhum produto publicado.", "No published products.")}</p>}</div></Sheet>}
    </Page>
  );
}
export async function newProduct(p: Project, b: Brand): Promise<Product> {
  const cost = estimateCost(p), raw = cost * 2.2, price = raw > 100 ? Math.ceil(raw / 50) * 50 : Math.ceil(raw);
  return { id: uid(), brand: b.id, project: p.id, name: p.name, about: "", price, cost, sizes: garmentById(p.garment).sizes, images: await firstImages(p), live: true, created: Date.now() };
}

export function BrandForm({ b, onClose }: { b: Brand; onClose: () => void }) {
  const [v, set] = useState(b), exists = getState().brands.some((x) => x.id === b.id);
  return <Sheet tall title={exists ? t("Editar marca", "Edit brand") : t("Nova marca", "New brand")} onClose={onClose}>
    <div className="logo-edit"><span className="logo">{v.logo ? <AssetImg id={v.logo} /> : <b>{v.name.slice(0, 2) || "?"}</b>}</span><FileButton onPick={async (f) => { try { set({ ...v, logo: (await importImage(f[0], 512)).asset }); } catch { toast(t("Não consegui abrir essa imagem.", "I couldn't open that image.")); } }}>{t("Mudar logótipo", "Change logo")}</FileButton></div>
    <Field label={t("Nome", "Name")}><input value={v.name} maxLength={40} onChange={(e) => set({ ...v, name: e.target.value })} /></Field>
    <Field label={t("Frase curta", "Tagline")}><input value={v.tagline} maxLength={90} onChange={(e) => set({ ...v, tagline: e.target.value })} /></Field>
    <Field label={t("Sobre a marca", "About")}><textarea rows={3} value={v.about} onChange={(e) => set({ ...v, about: e.target.value })} /></Field>
    <Field label="WhatsApp" hint={t("Com o indicativo do país, por exemplo 258 84 000 0000", "With country code, e.g. 258 84 000 0000")}><input type="tel" value={v.phone} onChange={(e) => set({ ...v, phone: e.target.value })} /></Field>
    <label className="check"><input type="color" value={v.accent} onChange={(e) => set({ ...v, accent: e.target.value })} />{t("Cor dos botões da loja", "Store button colour")}</label>
    <button className="btn main wide" disabled={!v.name.trim()} onClick={() => { put("brands", v); setSettings({ brand: v.id }); onClose(); }}>{t("Guardar marca", "Save brand")}</button>
    {exists && <Confirm className="btn danger wide" onYes={() => { drop("brands", b.id); onClose(); }}><Trash2 />{t("Apagar marca", "Delete brand")}</Confirm>}</Sheet>;
}

export function ProductForm({ p, onClose }: { p: Product; onClose: () => void }) {
  const [v, set] = useState(p), all = garmentById(getState().projects.find((x) => x.id === p.project)?.garment ?? "tee").sizes, exists = getState().products.some((x) => x.id === p.id), profit = v.price - v.cost;
  const save = (x = v) => { put("products", x); onClose(); };
  const listing = () => `${v.name}\n\n${v.about}\n\n${t("Tamanhos", "Sizes")}: ${v.sizes.join(", ")}\n${t("Preço", "Price")}: ${money(v.price)}`;
  return <Sheet tall title={exists ? t("Editar produto", "Edit product") : t("Novo produto", "New product")} onClose={onClose}>
    <div className="strip">{v.images.map((i) => <div className="pick" key={i}><AssetImg id={i} /><button className="x" aria-label={t("Tirar", "Remove")} onClick={() => set({ ...v, images: v.images.filter((x) => x !== i) })}>×</button></div>)}<FileButton className="pick add" multiple onPick={async (f) => { try { const ids = await Promise.all(f.map(async (x) => (await importImage(x, 1600)).asset)); set({ ...v, images: [...v.images, ...ids] }); } catch { toast(t("Não consegui abrir essa imagem.", "I couldn't open that image.")); } }}><Plus />{t("Foto", "Photo")}</FileButton></div>
    <Field label={t("Nome", "Name")}><input value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} /></Field>
    <Field label={t("Descrição", "Description")}><textarea rows={3} value={v.about} onChange={(e) => set({ ...v, about: e.target.value })} /></Field>
    <div className="row2"><Field label={t("Custo de produção", "Production cost")} hint={t("Estimativa. Põe o preço da tua gráfica.", "Estimate. Enter your printer's price.")}><input type="number" inputMode="decimal" min={0} value={v.cost} onChange={(e) => set({ ...v, cost: Math.max(0, +e.target.value) })} /></Field><Field label={t("Preço de venda", "Selling price")}><input type="number" inputMode="decimal" min={0} value={v.price} onChange={(e) => set({ ...v, price: Math.max(0, +e.target.value) })} /></Field></div>
    <p className={"profit" + (profit < 0 ? " bad" : "")}><span>{t("Ganhas por peça", "You earn per item")}</span><b>{money(profit)}</b><small>{v.price ? Math.round((profit / v.price) * 100) : 0}%</small></p>
    <Field label={t("Tamanhos à venda", "Sizes on sale")}><div className="chips">{all.map((s) => <button key={s} aria-pressed={v.sizes.includes(s)} onClick={() => set({ ...v, sizes: all.filter((x) => (x === s ? !v.sizes.includes(s) : v.sizes.includes(x))) })}>{s}</button>)}</div></Field>
    <label className="check"><input type="checkbox" checked={v.live} onChange={(e) => set({ ...v, live: e.target.checked })} />{t("Publicado na loja", "Published in store")}</label>
    <button className="btn main wide" disabled={!v.name.trim() || !v.sizes.length} onClick={() => save()}>{t("Guardar produto", "Save product")}</button>
    <h3 className="sub">TikTok Shop</h3><p>{t("Guarda as fotos e copia o texto para criares o anúncio na tua conta de vendedor do TikTok.", "Save the photos and copy the text to create the listing in your TikTok seller account.")}</p>
    <div className="row2"><button className="btn" onClick={() => shareText(listing())}><Copy />{t("Texto", "Text")}</button><button className="btn" onClick={async () => { for (const [i, id] of v.images.entries()) { const b = await getAsset(id); if (b) await saveFile({ name: `${slug(v.name)}-${i + 1}.${b.type === "image/png" ? "png" : "jpg"}`, blob: b }); } }}>{t("Guardar fotos", "Save photos")}</button></div>
    {exists && <Confirm className="btn danger wide" onYes={() => { drop("products", v.id); onClose(); }}><Trash2 />{t("Apagar produto", "Delete product")}</Confirm>}</Sheet>;
}
