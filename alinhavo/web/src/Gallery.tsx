import { Camera, Copy, Download, Factory, Pencil, Plus, Share2, Store, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { garmentName } from "./garments";
import { t } from "./i18n";
import { saveFile, shareFiles } from "./native";
import { MediaSheet, MediaThumb, mockupFile } from "./Photo";
import { printPack } from "./production";
import { assetUrl, drop, put, saveAsset, uid, useStore } from "./store";
import type { Board, Media, Project } from "./types";
import { AssetImg, Confirm, Empty, FileButton, Page, Sheet, Tabs, toast } from "./ui";
import { importImage, slug, toBlob } from "./util";
import { snapshot } from "./viewer";

type Nav = { edit: (p: Project) => void; shoot: (id: string) => void; sell: (p: Project) => void; sample: (p: Project) => void; create: () => void };

export function Gallery(nav: Nav) {
  const { projects, boards, media } = useStore((s) => s);
  const [tab, setTab] = useState<"designs" | "boards" | "media">("designs"), [open, setOpen] = useState<Project | null>(null), [m, setM] = useState<Media | null>(null), [board, setBoard] = useState<Board | null>(null);
  if (board) return <BoardEditor board={board} onBack={() => setBoard(null)} />;
  const cur = open && projects.find((p) => p.id === open.id);
  return (
    <Page title={t("Galeria", "Gallery")}>
      <Tabs value={tab} onChange={setTab} items={[["designs", t("Designs", "Designs")], ["boards", t("Painéis", "Canvas")], ["media", t("Fotos e vídeos", "Photos & videos")]]} />
      {tab === "designs" && (projects.length ? <div className="blank-grid">{projects.map((p) => <button key={p.id} onClick={() => setOpen(p)}>{p.thumb ? <AssetImg id={p.thumb} /> : <img src={`./blanks/${p.garment}.webp`} alt="" />}<b>{p.name}</b><small>{garmentName(p.garment)}</small></button>)}</div>
        : <Empty title={t("Os teus designs aparecem aqui", "Your designs show up here")} text={t("Escolhe uma peça e põe-lhe a tua ideia.", "Pick a garment and put your idea on it.")}><button className="btn main" onClick={nav.create}>{t("Criar o primeiro", "Create your first")}</button></Empty>)}
      {tab === "boards" && <><button className="btn wide" onClick={() => { const b: Board = { id: uid(), name: `${t("Painel", "Canvas")} ${boards.length + 1}`, bg: "#dfe3e6", updated: Date.now(), items: [] }; put("boards", b); setBoard(b); }}><Plus />{t("Novo painel", "New canvas")}</button>
        {boards.length ? <ul className="rows">{boards.map((b) => <li key={b.id}><button className="grow" onClick={() => setBoard(b)}><b>{b.name}</b><small>{b.items.length} {t("peças", "pieces")}</small></button><Confirm className="icon" onYes={() => drop("boards", b.id)}><Trash2 /></Confirm></li>)}</ul> : <p>{t("Junta várias peças num só quadro para montar a coleção ou um lookbook.", "Bring several pieces onto one canvas to plan a drop or a lookbook.")}</p>}</>}
      {tab === "media" && (media.length ? <div className="cells">{media.map((x) => <MediaThumb key={x.id} m={x} onClick={() => setM(x)} />)}</div> : <Empty title={t("Ainda sem fotos", "No photos yet")} text={t("Faz uma sessão com um dos teus designs.", "Run a shoot with one of your designs.")} />)}
      {m && <MediaSheet m={m} onClose={() => setM(null)} />}
      {cur && <ProjectSheet p={cur} nav={nav} onClose={() => setOpen(null)} />}
    </Page>
  );
}

export function ProjectSheet({ p, nav, onClose }: { p: Project; nav: Omit<Nav, "create">; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const work = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); } catch { toast(t("Não foi possível preparar os ficheiros. Fecha outras apps e tenta de novo.", "Could not prepare the files. Close other apps and try again.")); } setBusy(false); };
  return <Sheet tall title={p.name} onClose={onClose}>
    <div className="hero">{p.thumb ? <AssetImg id={p.thumb} /> : <img src={`./blanks/${p.garment}.webp`} alt="" />}</div>
    <div className="row2"><button className="btn main" onClick={() => nav.edit(p)}><Pencil />{t("Editar", "Edit")}</button><button className="btn main" onClick={() => nav.sell(p)}><Store />{t("Vender", "Sell")}</button></div>
    <ul className="rows acts">
      <li><button onClick={() => nav.shoot(p.id)}><Camera />{t("Sessão de fotos", "Photoshoot")}</button></li>
      <li><button onClick={() => nav.sample(p)}><Factory />{t("Encomendar amostra", "Order a sample")}</button></li>
      <li><button disabled={busy} onClick={() => work(async () => shareFiles([await mockupFile(p, 0), await mockupFile(p, 1)], p.name))}><Share2 />{t("Partilhar maquetes", "Share mockups")}</button></li>
      <li><button disabled={busy} onClick={() => work(async () => { for (const f of (await printPack(p)).files) await saveFile(f); })}><Download />{busy ? t("A preparar…", "Preparing…") : t("Guardar ficheiros de impressão", "Save print files")}</button></li>
      <li><button onClick={() => { put("projects", { ...p, id: uid(), name: `${p.name} 2`, created: Date.now(), updated: Date.now() }); toast(t("Design duplicado", "Design duplicated")); onClose(); }}><Copy />{t("Duplicar", "Duplicate")}</button></li>
      <li><Confirm className="danger" onYes={() => { drop("projects", p.id); onClose(); }}><Trash2 />{t("Apagar design", "Delete design")}</Confirm></li>
    </ul></Sheet>;
}

const BW = 1080, BH = 1350;
function BoardEditor({ board, onBack }: { board: Board; onBack: () => void }) {
  const projects = useStore((s) => s.projects);
  const [b, setB] = useState(board), [sel, setSel] = useState(""), [pick, setPick] = useState(false), box = useRef<HTMLDivElement>(null), cur = useRef(b);
  const ptr = useRef(new Map<number, { x: number; y: number }>()), start = useRef<{ d: number; a: number; w: number; rot: number } | null>(null);
  const set = (n: Board, save = false) => { cur.current = n; setB(n); if (save) put("boards", { ...n, updated: Date.now() }); };
  const item = (id: string, p: Partial<Board["items"][number]>) => set({ ...cur.current, items: cur.current.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  useEffect(() => () => put("boards", { ...cur.current, updated: Date.now() }), []);
  const add = (asset: string, ratio: number) => { const id = uid(); set({ ...cur.current, items: [...cur.current.items, { id, asset, ratio, x: BW / 2, y: BH / 2, w: 560, rot: 0 }] }, true); setSel(id); };
  const k = () => BW / (box.current?.clientWidth || 1);
  const one = b.items.find((i) => i.id === sel);
  const render = async () => {
    const c = document.createElement("canvas"); c.width = BW * 2; c.height = BH * 2; const x = c.getContext("2d")!; x.scale(2, 2); x.fillStyle = b.bg; x.fillRect(0, 0, BW, BH);
    for (const i of b.items) { const im = new Image(); im.src = await assetUrl(i.asset); await im.decode(); x.save(); x.translate(i.x, i.y); x.rotate((i.rot * Math.PI) / 180); x.drawImage(im, -i.w / 2, -i.w / i.ratio / 2, i.w, i.w / i.ratio); x.restore(); }
    return { name: `${slug(b.name)}.png`, blob: await toBlob(c) };
  };
  return (
    <Page title={b.name} onBack={onBack} action={<button className="icon" aria-label={t("Partilhar", "Share")} onClick={async () => shareFiles([await render()], b.name)}><Share2 /></button>}>
      <div className="board" ref={box} style={{ background: b.bg }} onPointerDown={(e) => {
        const id = (e.target as HTMLElement).dataset.id; e.currentTarget.setPointerCapture(e.pointerId); ptr.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptr.current.size === 1) setSel(id ?? "");
        else if (one) { const [p, q] = [...ptr.current.values()]; start.current = { d: Math.hypot(p.x - q.x, p.y - q.y), a: Math.atan2(q.y - p.y, q.x - p.x), w: one.w, rot: one.rot }; }
      }} onPointerMove={(e) => {
        const p = ptr.current.get(e.pointerId); if (!p) return; const o = cur.current.items.find((i) => i.id === sel), n = { x: e.clientX, y: e.clientY }; ptr.current.set(e.pointerId, n); if (!o) return;
        if (ptr.current.size === 2 && start.current) { const [u, v] = [...ptr.current.values()], s = start.current; item(sel, { w: Math.min(1600, Math.max(120, (s.w * Math.hypot(u.x - v.x, u.y - v.y)) / s.d)), rot: s.rot + ((Math.atan2(v.y - u.y, v.x - u.x) - s.a) * 180) / Math.PI }); }
        else item(sel, { x: o.x + (n.x - p.x) * k(), y: o.y + (n.y - p.y) * k() });
      }} onPointerUp={(e) => { ptr.current.delete(e.pointerId); start.current = null; put("boards", { ...cur.current, updated: Date.now() }); }} onPointerCancel={(e) => ptr.current.delete(e.pointerId)}>
        {b.items.map((i) => <BoardImg key={i.id} i={i} on={i.id === sel} />)}
        {!b.items.length && <p className="hint">{t("Adiciona peças e arrasta-as. Dois dedos para aumentar ou rodar.", "Add pieces and drag them. Two fingers to resize or rotate.")}</p>}
      </div>
      <div className="row2"><button className="btn main" onClick={() => setPick(true)}><Plus />{t("Adicionar", "Add")}</button><button className="btn" onClick={async () => saveFile(await render())}><Download />{t("Guardar", "Save")}</button></div>
      {one && <div className="row2"><button className="btn" onClick={() => set({ ...b, items: [...b.items.filter((i) => i.id !== sel), one] }, true)}>{t("Trazer à frente", "Bring to front")}</button><button className="btn danger" onClick={() => { set({ ...b, items: b.items.filter((i) => i.id !== sel) }, true); setSel(""); }}><Trash2 />{t("Tirar", "Remove")}</button></div>}
      <label className="check"><input type="color" value={b.bg} onChange={(e) => set({ ...b, bg: e.target.value })} onBlur={() => set(b, true)} />{t("Cor do fundo", "Background colour")}</label>
      {pick && <Sheet tall title={t("Adicionar ao painel", "Add to canvas")} onClose={() => setPick(false)}><FileButton onPick={async (f) => { try { const r = await importImage(f[0], 1600); add(r.asset, r.ratio); } catch { toast(t("Não consegui abrir essa imagem.", "I couldn't open that image.")); } setPick(false); }}><Plus />{t("Imagem do telemóvel", "Image from phone")}</FileButton>
        <div className="blank-grid">{projects.map((p) => <button key={p.id} onClick={async () => { setPick(false); add(await saveAsset(await snapshot(p, { w: 1000, h: 1000 }, "image/png")), 1); }}>{p.thumb ? <AssetImg id={p.thumb} /> : <img src={`./blanks/${p.garment}.webp`} alt="" />}<b>{p.name}</b></button>)}</div></Sheet>}
    </Page>
  );
}
function BoardImg({ i, on }: { i: Board["items"][number]; on: boolean }) {
  const [u, set] = useState(""); useEffect(() => { void assetUrl(i.asset).then(set); }, [i.asset]);
  return u ? <img src={u} alt="" data-id={i.id} draggable={false} className={on ? "on" : ""} style={{ width: `${(i.w / BW) * 100}%`, left: `${(i.x / BW) * 100}%`, top: `${(i.y / BH) * 100}%`, transform: `translate(-50%,-50%) rotate(${i.rot}deg)` }} /> : null;
}
