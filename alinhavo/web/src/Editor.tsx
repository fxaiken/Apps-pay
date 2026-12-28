import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Blend, Box, Copy, Eye, EyeOff, FlipHorizontal2, Heart, Image as ImageIcon, Layers, Lock, Maximize2, Move, Palette, Pencil, Plus, Redo2, RotateCw, Shapes, Shirt, Sparkles, SquareDashed, Trash2, Type, Undo2, Unlock, Wand2, Scissors } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { generateImage, hasKey } from "./ai";
import { rasterize } from "./compose";
import { FONTS } from "./fonts";
import { COLORS, FABRICS, garmentById, GARMENTS } from "./garments";
import type { Side } from "./geometry";
import { t } from "./i18n";
import { SHAPES, SHAPE_GROUPS } from "./shapes";
import { Stage } from "./stage3d";
import { drop, getAsset, getState, put, saveAsset, uid, useStore } from "./store";
import { TEMPLATES, fromTemplate } from "./templates";
import type { Blend as BlendMode, Design, Effect, Layer, Project, TextLayer } from "./types";
import { AssetImg, Chips, FileButton, Sheet, Tape, toast, useBack } from "./ui";
import { cutBackground, decode, importImage, layerName, newImage, newShape, newText, toBlob } from "./util";
import { snapshot } from "./viewer";

type Tool = "size" | "rotate" | "place" | "color" | "effect" | "font" | "arrange" | "opacity" | "text";
type Panel = "" | "add" | "ai" | "shapes" | "favs" | "layers" | "garment" | "templates" | "colour";

const EFFECTS: [Effect, string, string][] = [["none", "Normal", "None"], ["embroidery", "Bordado", "Embroidery"], ["puff", "Puff", "Puff"], ["distressed", "Gasto", "Distressed"], ["halftone", "Meio-tom", "Halftone"], ["outline", "Contorno", "Outline"], ["shadow", "Sombra", "Shadow"], ["glow", "Néon", "Glow"], ["foil", "Metalizado", "Foil"], ["mono", "Duas cores", "Duotone"], ["glitch", "Glitch", "Glitch"]];
const HAS_ACCENT: Effect[] = ["outline", "shadow", "glow", "foil", "mono"];
const SWATCH = ["#f4f4f2", "#17181a", "#e8431f", "#efc53d", "#d6ff3f", "#1f8a5b", "#2f5fd0", "#7a4bd0", "#ff7ab8", "#c22f34", "#9cc3dc", "#e6dcc8"];

function Colour({ value, onChange, onEnd, list = SWATCH }: { value: string; onChange: (c: string) => void; onEnd: () => void; list?: string[] }) {
  return (
    <div className="swatches">
      <label className="swatch any" aria-label={t("Outra cor", "Custom colour")}><input type="color" value={value} onChange={(e) => onChange(e.target.value)} onBlur={onEnd} /></label>
      {list.map((c) => <button key={c} className="swatch" aria-label={c} aria-pressed={c === value} style={{ background: c }} onClick={() => { onChange(c); onEnd(); }} />)}
    </div>
  );
}

const IDEAS: [string, string][] = [["Leão com coroa, estilo gravura", "Crowned lion, engraving style"], ["Carro japonês dos anos 90 a derrapar, estilo anime", "90s Japanese car drifting, anime style"], ["Flores de acácia em bordado antigo", "Acacia flowers, antique embroidery"], ["Caveira com auscultadores, tinta spray", "Skull with headphones, spray paint"], ["Mapa do metro inventado, minimalista", "Invented subway map, minimalist"], ["Polvo a jogar xadrez, banda desenhada", "Octopus playing chess, comic style"]];
const STYLES: [string, string][] = [["", t("Livre", "Free")], ["bold vector streetwear graphic, limited flat colours", "Streetwear"], ["hand-inked black and white illustration", t("Tinta", "Ink")], ["vintage distressed screen print", "Vintage"], ["glossy chrome Y2K graphic", "Y2K"], ["anime cel-shaded illustration", "Anime"], ["embroidered patch", t("Emblema", "Patch")]];

export function AiPanel({ onImage, onSettings }: { onImage: (b: Blob) => Promise<void>; onSettings: () => void }) {
  const [p, setP] = useState(""), [style, setStyle] = useState(""), [cut, setCut] = useState(true), [busy, setBusy] = useState(false);
  const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  if (!hasKey()) return <div className="stack"><p>{t("A geração de imagens usa a tua conta de IA da Google. Cola a chave uma vez e fica guardada só neste telemóvel.", "Image generation uses your own Google AI account. Paste the key once; it stays on this phone only.")}</p><button className="btn main" onClick={onSettings}>{t("Ligar a IA", "Connect AI")}</button></div>;
  const go = async () => {
    setBusy(true);
    try {
      const raw = await generateImage(`Design a print graphic for clothing: ${p}. ${style ? `Style: ${style}.` : ""} Single centred artwork, crisp edges${cut ? ", isolated on a completely flat pure white background with generous margin" : ""}. No garment, no mockup, no person wearing it, no watermark.`);
      if (!live.current) return;
      const c = await decode(raw); await onImage(await toBlob(cut ? cutBackground(c, 26) : c));
    } catch (e) { toast((e as Error).message); } finally { if (live.current) setBusy(false); }
  };
  return (
    <div className="stack">
      <textarea rows={3} value={p} onChange={(e) => setP(e.target.value)} placeholder={t("Descreve o desenho que queres", "Describe the graphic you want")} />
      <div className="chips scroll-x">{IDEAS.map((i) => <button key={i[1]} onClick={() => setP(t(...i))}>{t(...i)}</button>)}</div>
      <Chips value={style} items={STYLES} onChange={setStyle} />
      <label className="check"><input type="checkbox" checked={cut} onChange={(e) => setCut(e.target.checked)} />{t("Tirar o fundo", "Remove background")}</label>
      <button className="btn main" disabled={!p.trim() || busy} onClick={go}>{busy ? t("A criar…", "Creating…") : t("Criar desenho", "Create graphic")}</button>
    </div>
  );
}

const Shape = ({ d, color = "currentColor" }: { d: string; color?: string }) => <svg viewBox="-2 -2 104 104"><path d={d} fill={color} fillRule="evenodd" /></svg>;

export function Editor({ project, onDone, onSettings }: { project: Project; onDone: (p: Project) => void; onSettings: () => void }) {
  const [design, setDesign] = useState<Design>({ garment: project.garment, color: project.color, fabric: project.fabric, layers: project.layers });
  const [hist, setHist] = useState<{ list: Design[]; i: number }>({ list: [design], i: 0 });
  const [sel, setSel] = useState(""), [side, setSide] = useState<Side>("front"), [flat, setFlat] = useState(false), [panel, setPanel] = useState<Panel>(project.layers.length ? "" : "add"), [tool, setTool] = useState<Tool>("size"), [saving, setSaving] = useState(false), [name, setName] = useState(project.name);
  const favs = useStore((s) => s.favourites);
  const live = useRef(design), wrap = useRef<HTMLDivElement>(null), gl = useRef<HTMLCanvasElement>(null), c2 = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), created = useRef(project.created);
  const layer = design.layers.find((l) => l.id === sel);

  const change = useCallback((d: Design) => { live.current = d; setDesign(d); }, []);
  const persist = useCallback((d: Design) => { put("projects", { ...project, ...d, name: getState().projects.find((p) => p.id === project.id)?.name ?? project.name, thumb: getState().projects.find((p) => p.id === project.id)?.thumb ?? project.thumb, created: created.current, updated: Date.now() }); }, [project]);
  const commit = useCallback(() => { const d = live.current; setHist((h) => (h.list[h.i] === d ? h : { list: [...h.list.slice(Math.max(0, h.i - 49), h.i + 1), d], i: Math.min(h.i + 1, 50) })); persist(d); }, [persist]);
  const apply = (d: Design) => { change(d); commit(); };
  const patch = useCallback((id: string, p: Partial<Layer>) => change({ ...live.current, layers: live.current.layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)) }), [change]);
  const step = (n: number) => { const i = hist.i + n; if (i < 0 || i >= hist.list.length) return; setHist({ ...hist, i }); change(hist.list[i]); persist(hist.list[i]); };

  useEffect(() => {
    let s: Stage;
    try { s = new Stage(wrap.current!, gl.current!, c2.current!, { select: (id) => { setSel(id); if (id) setPanel(""); }, move: patch, commit, side: setSide }); }
    catch { toast(t("Este telemóvel não conseguiu abrir o editor 3D. Fecha outras apps e tenta de novo.", "This phone could not start the 3D editor. Close other apps and try again.")); return; }
    stage.current = s; return () => { stage.current = null; s.destroy(); };
  }, [patch, commit]);
  useEffect(() => { stage.current?.set(design, sel, side, flat); }, [design, sel, side, flat]);

  const add = (l: Layer) => { apply({ ...live.current, layers: [...live.current.layers, l] }); setSel(l.id); setPanel(""); setTool(l.type === "text" ? "text" : "size"); };
  const addBlob = async (b: Blob) => { const { asset, ratio } = await importImage(b); add(newImage(live.current, side, asset, ratio)); };
  const finish = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const thumb = await saveAsset(await snapshot(live.current, { w: 520, h: 520, yaw: live.current.layers.some((l) => l.side === "front" && !l.hidden) || !live.current.layers.length ? 0 : Math.PI }));
      const p: Project = { ...project, ...live.current, name: name.trim() || project.name, thumb, updated: Date.now() }; put("projects", p); onDone(p);
    } catch { toast(t("Não foi possível guardar. Liberta espaço e tenta de novo.", "Could not save. Free up space and try again.")); setSaving(false); }
  };
  useBack(true, () => { if (sel) setSel(""); else void finish(); });

  const favourite = async () => { if (!layer) return; const r = rasterize(layer, 1); if (!r) return; put("favourites", { id: uid(), layer, thumb: await saveAsset(await toBlob(r)) }); toast(t("Guardado nos favoritos", "Saved to favourites")); };
  const removeBg = async () => {
    if (layer?.type !== "image") return;
    try { const c = cutBackground(await decode((await getAsset(layer.asset))!)); patch(layer.id, { asset: await saveAsset(await toBlob(c)), ratio: c.width / c.height } as Partial<Layer>); commit(); } catch { toast(t("Não encontrei um fundo liso nesta imagem.", "No plain background found in this image.")); }
  };
  const reorder = (n: number) => { const a = [...design.layers], i = a.findIndex((l) => l.id === sel), j = i + n; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; apply({ ...design, layers: a }); };
  const remove = (id: string) => { apply({ ...live.current, layers: live.current.layers.filter((l) => l.id !== id) }); setSel(""); };
  const print = garmentById(design.garment).print, sleeves = garmentById(design.garment).sleeves;
  const spots = useMemo(() => {
    const out: [string, number, number, number][] = side === "front" ? [[t("Centro", "Centre"), print.x, print.y, 1]] : [[t("Costas", "Back"), 500, print.y, 1], [t("Nuca", "Nape"), 500, 235, 0.35]];
    if (side === "front" && print.w > 200) out.push([t("Peito esquerdo", "Left chest"), 595, 310, 0.35], [t("Peito direito", "Right chest"), 405, 310, 0.35]);
    if (sleeves) { const d = side === "front" ? 1 : -1; out.push([t("Manga esquerda", "Left sleeve"), 500 + d * sleeves.x, sleeves.y, 0.25], [t("Manga direita", "Right sleeve"), 500 - d * sleeves.x, sleeves.y, 0.25]); }
    return out;
  }, [side, print, sleeves]);

  const tools: [Tool, ReactNode, string][] = [
    ...(layer?.type === "text" ? [["text", <Pencil key="i" />, t("Texto", "Text")], ["font", <Type key="i" />, t("Letra", "Font")]] as [Tool, ReactNode, string][] : []),
    ["size", <Maximize2 key="i" />, t("Tamanho", "Size")], ["rotate", <RotateCw key="i" />, t("Rodar", "Rotate")], ["place", <Move key="i" />, t("Posição", "Position")],
    ...(layer?.type === "image" ? [] : [["color", <Palette key="i" />, t("Cor", "Colour")]] as [Tool, ReactNode, string][]),
    ["effect", <Wand2 key="i" />, t("Efeitos", "Effects")], ["opacity", <Blend key="i" />, t("Mistura", "Blend")], ["arrange", <Layers key="i" />, t("Ordem", "Arrange")],
  ];
  const set = (p: Partial<Layer>) => layer && patch(layer.id, p), setEnd = (p: Partial<Layer>) => { set(p); commit(); };
  const T2 = layer?.type === "text" ? (layer as TextLayer) : null;

  return (
    <section className="editor">
      <div className="stage" ref={wrap}><canvas ref={gl} className={flat ? "off" : ""} /><canvas ref={c2} className={flat ? "" : "off"} /></div>
      <div className="ed-top">
        <button className="round" aria-label={t("Desfazer", "Undo")} disabled={!hist.i} onClick={() => step(-1)}><Undo2 /></button>
        <button className="round" aria-label={t("Refazer", "Redo")} disabled={hist.i >= hist.list.length - 1} onClick={() => step(1)}><Redo2 /></button>
        <input aria-label={t("Nome do design", "Design name")} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn main small" disabled={saving} onClick={finish}>{saving ? "…" : t("Pronto", "Done")}</button>
      </div>
      <div className="ed-side">
        <button className="round" aria-pressed={!flat} aria-label="3D" onClick={() => setFlat(!flat)}>{flat ? <SquareDashed /> : <Box />}<b>{flat ? "2D" : "3D"}</b></button>
        <button className="round" aria-label={t("Peça", "Garment")} onClick={() => setPanel("garment")}><Shirt /></button>
        <button className="round" aria-label={t("Cor da peça", "Garment colour")} onClick={() => setPanel("colour")}><span className="dot" style={{ background: design.color }} /></button>
        <button className="round" aria-label={t("Camadas", "Layers")} onClick={() => setPanel("layers")}><Layers /></button>
      </div>
      <div className="ed-flip"><Chips value={side} items={[["front", t("Frente", "Front")], ["back", t("Costas", "Back")]]} onChange={(s) => { if (s === side) stage.current?.reset(); setSide(s); setSel(""); }} /></div>

      <div className="dock">
        {!layer ? (
          <div className="add-row">
            <button className="btn main" onClick={() => setPanel("add")}><Plus />{t("Adicionar", "Add")}</button>
            <button className="btn" onClick={() => setPanel("templates")}>{t("Modelos", "Templates")}</button>
          </div>
        ) : (
          <>
            <div className="tool-body">
              {tool === "size" && <Tape label={t("Tamanho", "Size")} value={Math.round(layer.scale * 100)} min={8} max={600} unit="%" onChange={(v) => set({ scale: v / 100 })} onEnd={commit} />}
              {tool === "rotate" && <Tape label={t("Rodar", "Rotate")} value={Math.round(layer.rot)} min={-180} max={180} unit="°" onChange={(v) => set({ rot: v })} onEnd={commit} />}
              {tool === "place" && <div className="stack tight"><div className="chips scroll-x">{spots.map(([n, x, y, k]) => <button key={n} onClick={() => setEnd({ x, y, ...(k < 1 ? { scale: k * (layer.type === "text" ? 0.9 : 1.1) } : {}) })}>{n}</button>)}</div>
                <Tape label="X" value={Math.round(layer.x)} min={0} max={1000} onChange={(v) => set({ x: v })} onEnd={commit} /><Tape label="Y" value={Math.round(layer.y)} min={0} max={1000} onChange={(v) => set({ y: v })} onEnd={commit} /></div>}
              {tool === "color" && layer.type !== "image" && <Colour value={layer.color} onChange={(c) => set({ color: c })} onEnd={commit} />}
              {tool === "effect" && <div className="stack tight"><div className="chips scroll-x">{EFFECTS.map(([k, a, b]) => <button key={k} aria-pressed={layer.effect === k} onClick={() => setEnd({ effect: k })}>{t(a, b)}</button>)}</div>
                {layer.effect !== "none" && <Tape label={t("Força", "Strength")} value={layer.amount} min={0} max={100} unit="%" onChange={(v) => set({ amount: v })} onEnd={commit} />}
                {HAS_ACCENT.includes(layer.effect) && <Colour value={layer.accent} onChange={(c) => set({ accent: c })} onEnd={commit} />}</div>}
              {tool === "opacity" && <div className="stack tight"><Tape label={t("Opacidade", "Opacity")} value={Math.round(layer.opacity * 100)} min={5} max={100} unit="%" onChange={(v) => set({ opacity: v / 100 })} onEnd={commit} />
                <Chips<BlendMode> value={layer.blend} items={[["source-over", "Normal"], ["multiply", t("Multiplicar", "Multiply")], ["screen", t("Clarear", "Screen")], ["overlay", t("Sobrepor", "Overlay")]]} onChange={(b) => setEnd({ blend: b })} /></div>}
              {tool === "arrange" && <div className="icons"><button onClick={() => reorder(1)}><ArrowUp />{t("Subir", "Up")}</button><button onClick={() => reorder(-1)}><ArrowDown />{t("Descer", "Down")}</button><button onClick={() => setEnd({ flip: !layer.flip })}><FlipHorizontal2 />{t("Espelhar", "Flip")}</button>
                {layer.type === "image" && <button onClick={removeBg}><Scissors />{t("Tirar fundo", "Cut out")}</button>}<button onClick={() => { setEnd({ locked: true }); setSel(""); }}><Lock />{t("Bloquear", "Lock")}</button></div>}
              {tool === "text" && T2 && <div className="stack tight"><textarea rows={2} aria-label={t("Texto", "Text")} value={T2.text} onChange={(e) => set({ text: e.target.value } as Partial<Layer>)} onBlur={commit} />
                <Tape label={t("Curva", "Curve")} value={T2.curve} min={-100} max={100} onChange={(v) => set({ curve: v } as Partial<Layer>)} onEnd={commit} /></div>}
              {tool === "font" && T2 && <div className="stack tight"><div className="fonts scroll-x">{Object.keys(FONTS).map((f) => <button key={f} aria-pressed={T2.font === f} style={{ fontFamily: `"${f}"`, fontWeight: FONTS[f].replace("italic ", "") }} onClick={() => setEnd({ font: f } as Partial<Layer>)}>{T2.text.split("\n")[0].slice(0, 9) || "Abc"}</button>)}</div>
                <div className="icons small"><button aria-pressed={T2.outlineOnly} onClick={() => setEnd({ outlineOnly: !T2.outlineOnly } as Partial<Layer>)}><Type />{t("Só linha", "Outline")}</button>{([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, I]) => <button key={a} aria-label={a} aria-pressed={T2.align === a} onClick={() => setEnd({ align: a } as Partial<Layer>)}><I /></button>)}</div>
                <Tape label={t("Espaço", "Spacing")} value={T2.spacing} min={-10} max={60} onChange={(v) => set({ spacing: v } as Partial<Layer>)} onEnd={commit} /><Tape label={t("Linhas", "Line height")} value={Math.round(T2.line * 100)} min={60} max={220} onChange={(v) => set({ line: v / 100 } as Partial<Layer>)} onEnd={commit} /></div>}
            </div>
            <div className="tools">{tools.map(([k, i, n]) => <button key={k} aria-pressed={tool === k} onClick={() => setTool(k)}>{i}{n}</button>)}
              <button onClick={() => { const l = { ...layer, id: uid(), x: layer.x + 30, y: layer.y + 30 }; add(l); }}><Copy />{t("Duplicar", "Duplicate")}</button><button onClick={favourite}><Heart />{t("Favorito", "Favourite")}</button><button onClick={() => remove(layer.id)}><Trash2 />{t("Apagar", "Delete")}</button></div>
          </>
        )}
      </div>

      {panel === "add" && <Sheet title={t("Adicionar à peça", "Add to garment")} onClose={() => setPanel("")}><div className="add-grid">
        <button onClick={() => setPanel("ai")}><Sparkles />{t("Criar com IA", "AI graphic")}</button><button onClick={() => add(newText(design, side))}><Type />{t("Texto", "Text")}</button>
        <FileButton className="tile" multiple onPick={async (f) => { try { for (const x of f) await addBlob(x); } catch { toast(t("Esse ficheiro não é uma imagem que eu consiga abrir.", "That file isn't an image I can open.")); } }}><ImageIcon />{t("Imagens", "Images")}</FileButton>
        <button onClick={() => setPanel("shapes")}><Shapes />{t("Formas", "Shapes")}</button><button onClick={() => setPanel("favs")}><Heart />{t("Favoritos", "Favourites")}</button><button onClick={() => setPanel("templates")}><Copy />{t("Modelos", "Templates")}</button></div></Sheet>}
      {panel === "ai" && <Sheet title={t("Criar com IA", "AI graphic")} onClose={() => setPanel("")}><AiPanel onImage={addBlob} onSettings={() => { persist(live.current); onSettings(); }} /></Sheet>}
      {panel === "shapes" && <Sheet tall title={t("Formas", "Shapes")} onClose={() => setPanel("")}>{SHAPE_GROUPS.map((g) => <div key={g.name[1]}><h3 className="sub">{t(...g.name)}</h3><div className="shape-grid">{g.ids.map((id) => <button key={id} aria-label={id} onClick={() => add(newShape(design, side, id))}><Shape d={SHAPES[id]} /></button>)}</div></div>)}</Sheet>}
      {panel === "favs" && <Sheet tall title={t("Favoritos", "Favourites")} onClose={() => setPanel("")}>{favs.length ? <div className="shape-grid big">{favs.map((f) => <div key={f.id} className="fav"><button onClick={() => add({ ...f.layer, id: uid(), side, hidden: false, locked: false })}><AssetImg id={f.thumb} /></button><button className="x" aria-label={t("Apagar", "Delete")} onClick={() => drop("favourites", f.id)}>×</button></div>)}</div> : <p>{t("Escolhe um elemento da peça e toca em Favorito para o reutilizares noutros designs.", "Select an element and tap Favourite to reuse it in other designs.")}</p>}</Sheet>}
      {panel === "templates" && <Sheet tall title={t("Modelos", "Templates")} onClose={() => setPanel("")}><p>{t("O modelo substitui o desenho atual. Podes desfazer.", "The template replaces the current artwork. You can undo.")}</p><TemplateGrid onPick={(d) => { apply(d); setSel(""); setPanel(""); setSide("front"); }} /></Sheet>}
      {panel === "colour" && <Sheet title={t("Cor e tecido", "Colour & fabric")} onClose={() => { commit(); setPanel(""); }}><Colour value={design.color} list={COLORS.map((c) => c.hex)} onChange={(c) => change({ ...live.current, color: c })} onEnd={commit} /><h3 className="sub">{t("Tecido", "Fabric")}</h3><div className="chips">{FABRICS.map((f) => <button key={f.id} aria-pressed={design.fabric === f.id} onClick={() => apply({ ...live.current, fabric: f.id })}>{t(...f.name)}{f.eco ? " · eco" : ""}</button>)}</div></Sheet>}
      {panel === "garment" && <Sheet tall title={t("Mudar de peça", "Change garment")} onClose={() => setPanel("")}><div className="blank-grid">{GARMENTS.map((g) => <button key={g.id} aria-pressed={g.id === design.garment} onClick={() => { apply({ ...live.current, garment: g.id }); setPanel(""); }}><img src={`./blanks/${g.id}.webp`} alt="" loading="lazy" /><b>{t(...g.name)}</b></button>)}</div></Sheet>}
      {panel === "layers" && <Sheet title={t("Camadas", "Layers")} onClose={() => setPanel("")}>{design.layers.length ? <ul className="rows">{[...design.layers].reverse().map((l) => <li key={l.id}><button className="grow" disabled={l.hidden || l.locked} onClick={() => { setSide(l.side); setSel(l.id); setPanel(""); }}><b>{layerName(l)}</b><small>{l.side === "front" ? t("Frente", "Front") : t("Costas", "Back")}</small></button>
        <button className="icon" aria-label={t("Mostrar ou esconder", "Show or hide")} onClick={() => { patch(l.id, { hidden: !l.hidden }); commit(); }}>{l.hidden ? <EyeOff /> : <Eye />}</button><button className="icon" aria-label={t("Bloquear ou desbloquear", "Lock or unlock")} onClick={() => { patch(l.id, { locked: !l.locked }); commit(); }}>{l.locked ? <Lock /> : <Unlock />}</button><button className="icon" aria-label={t("Apagar", "Delete")} onClick={() => remove(l.id)}><Trash2 /></button></li>)}</ul> : <p>{t("Ainda não há nada na peça.", "Nothing on the garment yet.")}</p>}</Sheet>}
    </section>
  );
}

export function TemplateGrid({ onPick }: { onPick: (d: Design, name: string) => void }) {
  return <div className="blank-grid">{TEMPLATES.map((m) => <button key={m.id} onClick={() => onPick(fromTemplate(m), m.name)}><img src={`./templates/${m.id}.webp`} alt="" loading="lazy" /><b>{m.name}</b><small>{t(...m.tag)}</small></button>)}</div>;
}
