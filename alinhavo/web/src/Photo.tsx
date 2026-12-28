import { Download, Share2, Trash2, Video, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { generateImage, generateVideo, hasKey } from "./ai";
import { garmentName } from "./garments";
import { t } from "./i18n";
import { saveFile, shareFiles } from "./native";
import { imageBackdrop, SCENES, still, turntable, videoSupported, type Motion, type Pose } from "./scenes";
import { drop, getAsset, put, saveAsset, uid, useStore } from "./store";
import type { Media, Project } from "./types";
import { AssetImg, Chips, Confirm, FileButton, Page, Sheet, Tabs, toast } from "./ui";
import { decode, importImage, slug } from "./util";
import { snapshot } from "./viewer";

type Mode = "still" | "model" | "video";
type Format = "4:5" | "1:1" | "9:16";
const PX: Record<Format, [number, number]> = { "4:5": [1440, 1800], "1:1": [1600, 1600], "9:16": [1080, 1920] };
const MODELS: { id: string; name: [string, string]; ai: string }[] = [
  { id: "w", name: ["Mulher", "Woman"], ai: "an adult woman" }, { id: "m", name: ["Homem", "Man"], ai: "an adult man" }, { id: "a", name: ["Andrógino", "Androgynous"], ai: "an adult androgynous model" }, { id: "duo", name: ["Casal", "Pair"], ai: "two adult models standing together" }, { id: "s", name: ["Sénior", "Senior"], ai: "a stylish model in their sixties" },
];
const LOOKS: { id: string; name: [string, string] }[] = [{ id: "dark-skinned African", name: ["Pele negra", "Dark skin"] }, { id: "brown-skinned", name: ["Pele morena", "Brown skin"] }, { id: "light-skinned", name: ["Pele clara", "Light skin"] }, { id: "East Asian", name: ["Leste-asiático", "East Asian"] }];
const POSES: { id: string; name: [string, string]; ai: string }[] = [{ id: "stand", name: ["De frente", "Facing"], ai: "standing, facing the camera, waist up" }, { id: "walk", name: ["A andar", "Walking"], ai: "mid-stride, full body" }, { id: "sit", name: ["Sentado", "Seated"], ai: "seated casually, full body" }, { id: "back", name: ["De costas", "From behind"], ai: "seen from behind, head turned" }];

export function Photo({ initial, onSettings }: { initial: string[]; onSettings: () => void }) {
  const projects = useStore((s) => s.projects);
  const [picked, setPicked] = useState<string[]>(initial), [uploads, setUploads] = useState<string[]>([]), [mode, setMode] = useState<Mode>("still"), [scene, setScene] = useState("studio"), [bg, setBg] = useState(""), [format, setFormat] = useState<Format>("4:5");
  const [pose, setPose] = useState<Pose>("front"), [motion, setMotion] = useState<Motion>("spin"), [model, setModel] = useState("w"), [look, setLook] = useState(LOOKS[0].id), [stance, setStance] = useState("stand"), [own, setOwn] = useState(""), [note, setNote] = useState("");
  const [engine, setEngine] = useState<"device" | "ai">("device"), [busy, setBusy] = useState<null | number>(null), [open, setOpen] = useState<Media | null>(null), [choose, setChoose] = useState(false);
  const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const chosen = picked.map((id) => projects.find((p) => p.id === id)).filter((p): p is Project => !!p), ai = engine === "ai" || mode === "model", sc = SCENES.find((s) => s.id === scene)!;
  const count = chosen.length + uploads.length;

  const refs = async () => {
    const out: Blob[] = [];
    for (const p of chosen) { out.push(await snapshot(p, { w: 1024, h: 1024 }, "image/png")); if (p.layers.some((l) => l.side === "back" && !l.hidden)) out.push(await snapshot(p, { w: 1024, h: 1024, yaw: Math.PI }, "image/png")); }
    for (const u of uploads) { const b = await getAsset(u); if (b) out.push(b); }
    return out;
  };
  const place = () => (bg ? "Use the last reference image as the location." : `Location: ${sc.ai}.`);
  const garments = () => chosen.map((p) => garmentName(p.garment)).join(", ") || "the product shown";
  const aiStill = async (withModel: boolean) => {
    const r = await refs(); let who = "";
    if (withModel) { const m = MODELS.find((x) => x.id === model)!; if (own) { r.push((await getAsset(own))!); who = "The model is the adult person in the reference portrait; keep their face and body exactly as they are."; } else who = `The model is ${m.ai}, ${look}.`; }
    if (bg) r.push((await getAsset(bg))!);
    const prompt = withModel ? `Editorial fashion photograph. ${who} They wear the exact garment(s) from the reference mockups (${garments()}), ${POSES.find((x) => x.id === stance)!.ai}, everyday fully clothed styling.` : `Premium still-life product photograph of the exact garment(s) from the reference mockups (${garments()}), no person.`;
    return generateImage(`${prompt} ${place()} ${note} Reproduce the printed artwork, its position, lettering and colours exactly. Realistic fabric, natural folds, no added text or logos.`, r, format);
  };
  const run = async () => {
    if (ai && !hasKey()) return onSettings();
    if (!ai && !chosen.length) return toast(t("As fotos carregadas precisam da IA. No telemóvel, escolhe um design teu.", "Uploaded photos need AI. On this phone, pick one of your designs."));
    setBusy(0);
    try {
      let blob: Blob, kind: Media["kind"] = "image"; const [w, h] = PX[format];
      if (!ai) {
        const own2 = bg ? await decode((await getAsset(bg))!) : null, paint = own2 ? imageBackdrop(own2) : sc.paint;
        if (mode === "video") { if (!videoSupported()) throw new Error(t("Atualiza o Android System WebView para criar vídeos.", "Update Android System WebView to create videos.")); kind = "video"; const [vw, vh] = format === "1:1" ? [1080, 1080] : format === "4:5" ? [864, 1080] : [720, 1280]; blob = await turntable(chosen[0], paint, motion, vw, vh, 6, (p) => live.current && setBusy(Math.max(0.01, p)), () => live.current); }
        else blob = await still(chosen.slice(0, 3), paint, chosen.length > 1 && pose === "both" ? "front" : pose, w, h);
      } else if (mode === "video") { kind = "video"; const first = await aiStill(true); blob = await generateVideo(`Fashion campaign video. The model moves naturally, the garment stays exactly the same. ${note}`, first, "9:16", () => live.current); }
      else blob = await aiStill(mode === "model");
      if (!live.current) return;
      const m: Media = { id: uid(), asset: await saveAsset(blob), kind, created: Date.now(), title: chosen[0]?.name ?? t("Sessão", "Shoot"), project: chosen[0]?.id }; put("media", m); setOpen(m);
    } catch (e) { if (live.current) toast((e as Error).message || t("Algo correu mal. Tenta de novo.", "Something went wrong. Try again.")); } finally { if (live.current) setBusy(null); }
  };
  const upload = async (f: File[], set: (id: string) => void) => { try { for (const x of f) set((await importImage(x, 1600)).asset); } catch { toast(t("Não consegui abrir essa imagem.", "I couldn't open that image.")); } };

  return (
    <Page title={t("Sessão de fotos", "Photoshoot")}>
      <Tabs value={mode} onChange={setMode} items={[["still", t("Produto", "Still life")], ["model", t("Modelo", "Model")], ["video", t("Vídeo", "Video")]]} />
      <h2 className="sub">{t("Peças", "Pieces")}</h2>
      <div className="strip">
        {chosen.map((p) => <div key={p.id} className="pick"><AssetImg id={p.thumb} alt={p.name} /><button className="x" aria-label={t("Tirar", "Remove")} onClick={() => setPicked(picked.filter((x) => x !== p.id))}><X /></button></div>)}
        {uploads.map((u) => <div key={u} className="pick"><AssetImg id={u} /><button className="x" aria-label={t("Tirar", "Remove")} onClick={() => setUploads(uploads.filter((x) => x !== u))}><X /></button></div>)}
        {count < 3 && <button className="pick add" onClick={() => setChoose(true)}><Plus />{t("Escolher", "Choose")}</button>}
      </div>
      {mode === "model" && <><h2 className="sub">{t("Modelo", "Model")}</h2>
        {own ? <div className="strip"><div className="pick"><AssetImg id={own} /><button className="x" aria-label={t("Tirar", "Remove")} onClick={() => setOwn("")}><X /></button></div></div> : <><Chips value={model} items={MODELS.map((m) => [m.id, t(...m.name)])} onChange={setModel} /><Chips value={look} items={LOOKS.map((m) => [m.id, t(...m.name)])} onChange={setLook} /></>}
        <FileButton className="link" onPick={(f) => upload(f.slice(0, 1), setOwn)}>{t("Usar foto de uma pessoa adulta que autorizou", "Use a photo of a consenting adult")}</FileButton>
        <Chips value={stance} items={POSES.map((m) => [m.id, t(...m.name)])} onChange={setStance} /></>}
      <h2 className="sub">{t("Fundo", "Background")}</h2>
      <div className="strip">{SCENES.map((s) => <button key={s.id} className="scene" aria-pressed={!bg && scene === s.id} onClick={() => { setScene(s.id); setBg(""); }}><i style={{ background: s.css }} />{t(...s.name)}</button>)}
        <FileButton className={"scene" + (bg ? " on" : "")} onPick={(f) => upload(f.slice(0, 1), setBg)}>{bg ? <AssetImg id={bg} /> : <i className="plus"><Plus /></i>}{t("O teu", "Your own")}</FileButton></div>
      {!ai && mode === "still" && <><h2 className="sub">{t("Ângulo", "Angle")}</h2><Chips<Pose> value={pose} items={[["front", t("Frente", "Front")], ["back", t("Costas", "Back")], ["angle", t("De lado", "Angled")], ["both", t("Frente e costas", "Front & back")]]} onChange={setPose} /></>}
      {!ai && mode === "video" && <><h2 className="sub">{t("Movimento", "Motion")}</h2><Chips<Motion> value={motion} items={[["spin", t("Volta completa", "Full spin")], ["sway", t("Balanço", "Sway")], ["reveal", t("Revelação", "Reveal")]]} onChange={setMotion} /></>}
      {!(ai && mode === "video") && <><h2 className="sub">{t("Formato", "Format")}</h2><Chips<Format> value={format} items={[["4:5", "4:5"], ["1:1", "1:1"], ["9:16", "9:16"]]} onChange={setFormat} /></>}
      {mode !== "model" && <><h2 className="sub">{t("Como criar", "How to create")}</h2><Chips value={engine} items={[["device", t("No telemóvel, grátis", "On this phone, free")], ["ai", t("Com IA, realista", "With AI, realistic")]]} onChange={setEngine} /></>}
      {ai && <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Detalhes extra: luz, ambiente, acessórios", "Extra details: light, mood, accessories")} />}
      <button className="btn main wide" disabled={!count || busy !== null} onClick={run}>{busy !== null ? (busy > 0 ? `${t("A gravar", "Recording")} ${Math.round(busy * 100)}%` : t("A criar…", "Creating…")) : ai && !hasKey() ? t("Ligar a IA para criar", "Connect AI to create") : mode === "video" ? t("Criar vídeo", "Create video") : t("Tirar foto", "Take photo")}</button>
      {choose && <Sheet tall title={t("Escolher peças", "Choose pieces")} onClose={() => setChoose(false)}>
        <FileButton multiple onPick={async (f) => { const ids: string[] = []; await upload(f.slice(0, 3 - count), (id) => ids.push(id)); setUploads([...uploads, ...ids]); setChoose(false); }}><Plus />{t("Carregar foto de um produto", "Upload a product photo")}</FileButton>
        {projects.length ? <div className="blank-grid">{projects.map((p) => <button key={p.id} aria-pressed={picked.includes(p.id)} onClick={() => { setPicked(picked.includes(p.id) ? picked.filter((x) => x !== p.id) : [...picked, p.id].slice(0, 3 - uploads.length)); setChoose(false); }}><AssetImg id={p.thumb} /><b>{p.name}</b></button>)}</div> : <p>{t("Ainda não tens designs. Cria o primeiro no separador Criar.", "No designs yet. Make your first in the Create tab.")}</p>}</Sheet>}
      {open && <MediaSheet m={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}

export function MediaView({ m }: { m: Media }) {
  const [u, set] = useState("");
  useEffect(() => { let url = ""; void getAsset(m.asset).then((b) => { if (b) set((url = URL.createObjectURL(b))); }); return () => URL.revokeObjectURL(url); }, [m.asset]);
  return !u ? <span className="ph" /> : m.kind === "video" ? <video src={u} controls playsInline loop autoPlay muted /> : <img src={u} alt={m.title} />;
}
export function MediaSheet({ m, onClose }: { m: Media; onClose: () => void }) {
  const file = async () => { const b = (await getAsset(m.asset))!; return { name: `${slug(m.title)}-${m.id.slice(-4)}.${b.type.split("/")[1].replace("jpeg", "jpg")}`, blob: b }; };
  const product = useStore((s) => s.products).find((p) => p.project === m.project);
  return <Sheet tall title={m.title} onClose={onClose}><div className="media-view"><MediaView m={m} /></div><div className="row2"><button className="btn main" onClick={async () => saveFile(await file())}><Download />{t("Guardar", "Save")}</button><button className="btn" onClick={async () => shareFiles([await file()])}><Share2 />{t("Partilhar", "Share")}</button></div>
    {product && m.kind === "image" && !product.images.includes(m.asset) && <button className="btn wide" onClick={() => { put("products", { ...product, images: [m.asset, ...product.images] }); toast(t("Foto adicionada ao produto", "Photo added to product")); }}><Plus />{t("Usar no produto", "Use on product")} {product.name}</button>}
    <Confirm className="btn danger wide" onYes={() => { drop("media", m.id); onClose(); }}><Trash2 />{t("Apagar", "Delete")}</Confirm></Sheet>;
}
export const MediaThumb = ({ m, onClick }: { m: Media; onClick: () => void }) => <button className="cell" onClick={onClick}>{m.kind === "video" ? <span className="vid"><Video /><small>{m.title}</small></span> : <AssetImg id={m.asset} alt={m.title} />}</button>;
export const mockupFile = async (p: Project, side: 0 | 1) => ({ name: `${slug(p.name)}-${side + 1}.png`, blob: await snapshot(p, { w: 1600, h: 1600, yaw: side * Math.PI }, "image/png") });
export const firstImages = async (p: Project) => { const ids = [await saveAsset(await still([p], SCENES[0].paint, "front", 1200, 1200))]; if (p.layers.some((l) => l.side === "back" && !l.hidden)) ids.push(await saveAsset(await still([p], SCENES[0].paint, "back", 1200, 1200))); return ids; };
