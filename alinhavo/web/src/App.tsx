import { Camera, Images, PackageOpen, Settings as Cog, Shirt, Store } from "lucide-react";
import { useEffect, useState } from "react";
import { BrandForm, BrandScreen, newProduct, ProductForm } from "./Brand";
import { Editor, TemplateGrid } from "./Editor";
import { Gallery, ProjectSheet } from "./Gallery";
import { CATEGORIES, garmentById, garmentName, GARMENTS, type Category } from "./garments";
import { getLang, t } from "./i18n";
import { saveFile, takeShared } from "./native";
import { Orders, SampleSheet } from "./Orders";
import { Photo } from "./Photo";
import { exportBackup, importBackup, onSaveError, setSettings, uid, useStore } from "./store";
import type { Brand, Design, Product, Project } from "./types";
import { AssetImg, Chips, Field, FileButton, Page, Tabs, toast, Toaster, useBack } from "./ui";
import { CURRENCIES, currentBrand, estimateCost, importImage, money, newImage } from "./util";

type Tab = "create" | "photo" | "gallery" | "brand" | "orders";

export function App() {
  const s = useStore((x) => x);
  const [tab, setTab] = useState<Tab>("create"), [editing, setEditing] = useState<Project | null>(null), [settings, setSet] = useState(false), [after, setAfter] = useState<Project | null>(null), [sample, setSample] = useState<Project | null>(null), [prod, setProd] = useState<Product | null>(null), [brand, setBrand] = useState<{ b: Brand; then: Project } | null>(null), [shoot, setShoot] = useState<{ n: number; ids: string[] }>({ n: 0, ids: [] });
  useBack(tab !== "create" && !editing && !settings, () => setTab("create"));
  useEffect(() => { onSaveError(() => toast(t("Sem espaço para guardar. Liberta memória no telemóvel.", "No space left to save. Free up storage on your phone."))); }, []);

  const start = (d: Design, name?: string) => { const n = Date.now(); setEditing({ ...d, id: uid(), name: name ?? garmentName(d.garment), created: n, updated: n, thumb: "" }); };
  useEffect(() => {
    // imagem partilhada de outra app: abre logo numa t-shirt
    const f = async () => { const b = takeShared(); if (!b) return; try { const { asset, ratio } = await importImage(b); const d: Design = { garment: "tee", color: "#f4f4f2", fabric: "cotton", layers: [] }; start({ ...d, layers: [newImage(d, "front", asset, ratio)] }); } catch { toast(t("Não consegui abrir essa imagem.", "I couldn't open that image.")); } };
    window.alinhavoShared = () => void f(); void f();
  }, []);
  if (!s.settings.onboarded) return <><Onboarding /><Toaster /></>;

  const sell = async (p: Project) => {
    const b = currentBrand(); setAfter(null); setTab("brand");
    if (!b) return setBrand({ b: { id: uid(), name: "", tagline: "", about: "", logo: "", live: false, phone: "", accent: "#15171c" }, then: p });
    const has = s.products.find((x) => x.project === p.id && x.brand === b.id); setProd(has ?? (await newProduct(p, b)));
  };
  const nav = { edit: (p: Project) => { setAfter(null); setEditing(p); }, shoot: (id: string) => { setAfter(null); setShoot({ n: shoot.n + 1, ids: [id] }); setTab("photo"); }, sell, sample: (p: Project) => { setAfter(null); setSample(p); } };
  const tabs: [Tab, typeof Shirt, string][] = [["create", Shirt, t("Criar", "Create")], ["photo", Camera, t("Fotos", "Photos")], ["gallery", Images, t("Galeria", "Gallery")], ["brand", Store, t("Marca", "Brand")], ["orders", PackageOpen, t("Pedidos", "Orders")]];
  const fresh = s.orders.some((o) => o.kind === "sale" && o.status === "new");
  return (
    <>
      <main className="shell" hidden={!!editing || settings}>
        {tab === "create" && <Create onStart={start} onSettings={() => setSet(true)} projects={s.projects} onOpen={setAfter} />}
        {tab === "photo" && <Photo key={shoot.n} initial={shoot.ids} onSettings={() => setSet(true)} />}
        {tab === "gallery" && <Gallery {...nav} create={() => setTab("create")} />}
        {tab === "brand" && <BrandScreen projects={s.projects} />}
        {tab === "orders" && <Orders />}
        <nav>{tabs.map(([k, I, n]) => <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}><I />{n}{k === "orders" && fresh && <i className="new-dot" />}</button>)}</nav>
      </main>
      {editing && !settings && <Editor key={editing.id} project={editing} onSettings={() => { setEditing(s.projects.find((p) => p.id === editing.id) ?? editing); setSet(true); }} onDone={(p) => { setEditing(null); setAfter(p); }} />}
      {settings && <SettingsPage onBack={() => setSet(false)} />}
      {after && !editing && <ProjectSheet p={s.projects.find((p) => p.id === after.id) ?? after} nav={nav} onClose={() => setAfter(null)} />}
      {sample && <SampleSheet p={sample} onClose={(done) => { setSample(null); if (done) setTab("orders"); }} />}
      {prod && <ProductForm p={prod} onClose={() => setProd(null)} />}
      {brand && <BrandForm b={brand.b} onClose={() => { const p = brand.then; setBrand(null); const b = currentBrand(); if (b) void newProduct(p, b).then(setProd); }} />}
      <Toaster />
    </>
  );
}

function Create({ onStart, onSettings, projects, onOpen }: { onStart: (d: Design, name?: string) => void; onSettings: () => void; projects: Project[]; onOpen: (p: Project) => void }) {
  const [cat, setCat] = useState<Category | null>(null), [view, setView] = useState<"blanks" | "templates">("blanks");
  const from = (id: string) => money(estimateCost({ garment: id, color: "#f4f4f2", fabric: "cotton", layers: [] }));
  if (cat) { const c = CATEGORIES.find((x) => x.id === cat)!; return <Page title={t(...c.name)} onBack={() => setCat(null)}><div className="blank-grid">{GARMENTS.filter((g) => g.cat === cat).map((g) => <button key={g.id} onClick={() => onStart({ garment: g.id, color: "#f4f4f2", fabric: "cotton", layers: [] })}><img src={`./blanks/${g.id}.webp`} alt="" /><b>{t(...g.name)}</b><small>{t("custo cerca de", "costs about")} {from(g.id)}</small></button>)}</div></Page>; }
  return (
    <section className="page">
      <header className="top"><b className="wordmark">alinhavo</b><button className="icon" aria-label={t("Definições", "Settings")} onClick={onSettings}><Cog /></button></header>
      <div className="scroll">
        <h1 className="lead">{t("O que vamos desenhar hoje?", "What are you making today?")}</h1>
        {projects.length > 0 && <div className="strip recent">{projects.slice(0, 8).map((p) => <button key={p.id} className="pick" aria-label={p.name} onClick={() => onOpen(p)}>{p.thumb ? <AssetImg id={p.thumb} /> : <img src={`./blanks/${p.garment}.webp`} alt="" />}</button>)}</div>}
        <Tabs value={view} onChange={setView} items={[["blanks", t("Peças lisas", "Blanks")], ["templates", t("Modelos", "Templates")]]} />
        {view === "blanks" ? <div className="blank-grid">{CATEGORIES.map((c) => { const list = GARMENTS.filter((g) => g.cat === c.id), min = list.reduce((a, g) => (garmentById(a).cost <= g.cost ? a : g.id), list[0].id); return <button key={c.id} onClick={() => setCat(c.id)}><img src={`./blanks/${c.cover}.webp`} alt="" /><b>{t(...c.name)}</b><small>{t("desde", "from")} {from(min)}</small></button>; })}</div> : <TemplateGrid onPick={onStart} />}
      </div>
    </section>
  );
}

function Onboarding() {
  const [i, setI] = useState(0); useStore((x) => x.settings);
  const steps: [string, string, string][] = [
    ["trovao", t("Desenha em cima da peça", "Design right on the garment"), t("Roda a peça em 3D, junta texto, formas e imagens, e vê o bordado ou a estampa como vai ficar.", "Turn the garment in 3D, add text, shapes and images, and see the embroidery or print as it will look.")],
    ["maresia", t("Fotografa sem estúdio", "Shoot without a studio"), t("Põe o design num cenário, cria fotos e vídeos e guarda-os para as redes.", "Place your design in a scene, make photos and videos and save them for social.")],
    ["corrida", t("Vende com o teu nome", "Sell under your name"), t("Cria a marca, define o lucro, partilha a loja e segue cada pedido até à entrega.", "Create your brand, set your profit, share the store and follow each order to delivery.")],
  ];
  const [img, h, p] = steps[i];
  return <section className="onboard"><header className="top"><b className="wordmark">alinhavo</b><Chips value={getLang()} items={[["pt", "PT"], ["en", "EN"]]} onChange={(l) => setSettings({ lang: l })} /></header><img key={img} src={`./templates/${img}.webp`} alt="" /><div><h1>{h}</h1><p>{p}</p><div className="stitches" aria-hidden>{steps.map((_, k) => <i key={k} className={k <= i ? "on" : ""} />)}</div><button className="btn main wide" onClick={() => (i < 2 ? setI(i + 1) : setSettings({ onboarded: true }))}>{i < 2 ? t("Continuar", "Continue") : t("Começar a criar", "Start creating")}</button></div></section>;
}

function SettingsPage({ onBack }: { onBack: () => void }) {
  const s = useStore((x) => x.settings), [key, setKey] = useState(s.geminiKey);
  return <Page title={t("Definições", "Settings")} onBack={onBack}>
    <Field label={t("Língua", "Language")}><Chips value={getLang()} items={[["pt", "Português"], ["en", "English"]]} onChange={(l) => setSettings({ lang: l })} /></Field>
    <Field label={t("Moeda", "Currency")} hint={t("Muda só o símbolo. Os preços já guardados não são convertidos.", "Changes the symbol only. Saved prices aren't converted.")}><select value={s.currency} onChange={(e) => setSettings({ currency: e.target.value })}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select></Field>
    <h2 className="sub">{t("Inteligência artificial", "Artificial intelligence")}</h2>
    <p>{t("Cria uma chave em aistudio.google.com e cola-a aqui. A Google cobra diretamente a ti o que usares. As imagens que enviares para a IA vão para a Google.", "Create a key at aistudio.google.com and paste it here. Google bills you directly for usage. Images you send to the AI go to Google.")}</p>
    <Field label={t("Chave da IA da Google", "Google AI key")}><input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} onBlur={() => setSettings({ geminiKey: key.trim() })} /></Field>
    <Field label={t("Modelo de imagem", "Image model")}><input value={s.imageModel} onChange={(e) => setSettings({ imageModel: e.target.value.trim() })} /></Field>
    <Field label={t("Modelo de vídeo", "Video model")}><input value={s.videoModel} onChange={(e) => setSettings({ videoModel: e.target.value.trim() })} /></Field>
    <h2 className="sub">{t("Os teus dados", "Your data")}</h2>
    <p>{t("Tudo fica só neste telemóvel. Faz uma cópia para mudar de aparelho.", "Everything stays on this phone. Make a backup to move to another device.")}</p>
    <div className="row2"><button className="btn" onClick={async () => saveFile({ name: `alinhavo-${new Date().toISOString().slice(0, 10)}.json`, blob: await exportBackup() })}>{t("Fazer cópia", "Back up")}</button>
      <FileButton accept="application/json,.json" onPick={async (f) => { try { await importBackup(await f[0].text()); toast(t("Cópia recuperada", "Backup restored")); } catch { toast(t("Este ficheiro não é uma cópia do Alinhavo.", "This file isn't an Alinhavo backup.")); } }}>{t("Recuperar", "Restore")}</FileButton></div>
  </Page>;
}
