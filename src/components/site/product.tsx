"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ProductView } from "@/lib/store/content";
import { fit, href, pick } from "@/lib/store/i18n";
import type { Shot, View } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { useDialog } from "./bag";
import { FavButton, Film, Img, Notify, Price, Share, Stepper } from "./bits";
import { InstagramBuy } from "./instagram";
import { useSite } from "./state";

const viewName = (view: View, t: (pt: string, en: string) => string) => ({ front: t("Frente", "Front"), back: t("Costas", "Back"), detail: t("Detalhe", "Detail"), lifestyle: t("Vestido", "Worn") })[view];

function Zoom({ shots, at, setAt }: { shots: Shot[]; at: number | null; setAt: (i: number | null) => void }) {
  const { t, lang } = useSite();
  const dialog = useDialog(at !== null, () => setAt(null));
  const [big, setBig] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const shot = at === null ? undefined : shots[at];
  const go = (step: number) => {
    setBig(false);
    setAt(((at ?? 0) + step + shots.length) % shots.length);
  };
  function toggle(e: React.MouseEvent) {
    const el = pane.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    setBig(!big);
    // Aproxima no ponto em que se tocou.
    requestAnimationFrame(() => el.scrollTo({ left: el.scrollWidth * x - box.width / 2, top: el.scrollHeight * y - box.height / 2 }));
  }
  return (
    <dialog {...dialog} aria-label={t("Fotografia ampliada", "Enlarged photo")} className="sheet tone tone-cream" onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
      {shot && (
        <div className="flex h-full flex-col">
          <div className="pad flex h-[var(--bar)] shrink-0 items-center justify-between gap-4">
            <p>{viewName(shot.view, t)}</p>
            <div className="flex gap-5">
              {shots.length > 1 && <button type="button" onClick={() => go(-1)} className="link min-h-11">{t("Anterior", "Previous")}</button>}
              {shots.length > 1 && <button type="button" onClick={() => go(1)} className="link min-h-11">{t("Seguinte", "Next")}</button>}
              <button type="button" onClick={() => setAt(null)} className="link min-h-11">{t("Fechar", "Close")}</button>
            </div>
          </div>
          <div ref={pane} onClick={toggle} className={cn("flex-1 overflow-auto overscroll-contain", big ? "cursor-zoom-out" : "cursor-zoom-in")}>
            <div className={cn("relative", big ? "h-[230%] w-[230%]" : "size-full")}><Img src={shot.src} alt={pick(lang, shot.alt)} sizes={big ? "230vw" : "100vw"} className="object-contain" /></div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function SizeGuide({ product, open, close }: { product: ProductView; open: boolean; close: () => void }) {
  const { t } = useSite();
  const dialog = useDialog(open, close);
  const [chest, setChest] = useState("");
  const rows = product.sizeChart;
  const cols = ([["chest", t("Peito", "Chest")], ["length", t("Comprimento", "Length")], ["shoulder", t("Ombro", "Shoulder")], ["sleeve", t("Manga", "Sleeve")]] as const).filter(([k]) => rows.some((r) => r[k] !== null));
  const target = Number(chest.replace(",", "."));
  const withChest = rows.filter((r) => r.chest !== null);
  const match = target > 0 && withChest.length ? withChest.reduce((a, b) => (Math.abs((b.chest ?? 0) - target) < Math.abs((a.chest ?? 0) - target) ? b : a)) : null;
  return (
    <dialog {...dialog} aria-label={t("Guia de tamanhos", "Size guide")} className="drawer tone tone-cream">
      <div className="h-full overflow-y-auto px-6 pt-4 pb-10">
        <div className="flex items-center justify-between"><h2 className="wide wide-md">{t("Guia de tamanhos", "Size guide")}</h2><button type="button" onClick={close} className="link min-h-11">{t("Fechar", "Close")}</button></div>
        <p className="quiet my-4">{t("Medidas da peça estendida, em centímetros. Compara com uma peça tua que te assente bem.", "Garment laid flat, in centimetres. Compare with something you own that fits you well.")}</p>
        <table className="num w-full text-left">
          <thead><tr className="line border-b"><th scope="col" className="py-2">{t("Tam.", "Size")}</th>{cols.map(([k, l]) => <th key={k} scope="col" className="py-2 font-normal">{l}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.size} className={cn("line border-b", match?.size === r.size && "bg-black/10")}><th scope="row" className="py-3">{r.size}</th>{cols.map(([k]) => <td key={k}>{r[k] ?? ""}</td>)}</tr>)}</tbody>
        </table>
        {withChest.length > 0 && (
          <label className="mt-8 block">
            {t("Peito da tua peça, de axila a axila (cm)", "Chest of your own piece, pit to pit (cm)")}
            <input value={chest} onChange={(e) => setChest(e.target.value)} inputMode="decimal" className="field max-w-40" />
          </label>
        )}
        <p role="status" className="mt-3 min-h-6 font-semibold">{match && t(`O mais próximo é o ${match.size}.`, `${match.size} is the closest.`)}</p>
      </div>
    </dialog>
  );
}

interface ProductStageProps {
  product: ProductView;
  initial: string;
  opens: string;
  children: ReactNode;
}

export function ProductStage({ product, initial, opens, children }: ProductStageProps) {
  const { t, lang, addToBag, instagram } = useSite();
  const router = useRouter();
  const [sku, setSku] = useState(initial);
  const [size, setSize] = useState("");
  const [warn, setWarn] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [guide, setGuide] = useState(false);
  const [added, setAdded] = useState(false);
  const [qty, setQty] = useState(1);
  const [docked, setDocked] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const sizes = useRef<HTMLFieldSetElement>(null);
  const variant = product.variants.find((v) => v.sku === sku) ?? product.variants[0];
  const left = (s: string) => product.stock[`${variant.sku}:${s}`];
  const out = (s: string) => variant.soldOut || left(s) === 0;
  const allOut = (product.sizes.length ? product.sizes : [""]).every(out);
  const canBuy = product.buyable && !allOut;
  const count = left(size);
  const most = Math.min(10, count ?? 10);

  useEffect(() => {
    if (!actions.current) return;
    const seen = new IntersectionObserver(([entry]) => setDocked(!entry.isIntersecting));
    seen.observe(actions.current);
    return () => seen.disconnect();
  }, []);

  function choose(next: string) {
    setSku(next);
    setQty(1);
    setAdded(false);
    if (size && product.stock[`${next}:${size}`] === 0) setSize("");
    history.replaceState(history.state, "", `${location.pathname}?c=${next}`);
  }
  function ready(): boolean {
    if (!product.sizes.length || size) return true;
    setWarn(true);
    sizes.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    sizes.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    return false;
  }
  function add() {
    if (!ready()) return;
    addToBag({ sku: variant.sku, size, qty });
    setAdded(true);
  }
  function buy() {
    if (ready()) router.push(href(lang, `/checkout?item=${encodeURIComponent(variant.sku)}${size ? `&size=${encodeURIComponent(size)}` : ""}${qty > 1 ? `&qty=${qty}` : ""}`));
  }

  const shots = variant.images;
  return (
    <div className="tone tone-cream">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(22rem,30rem)]">
        <section aria-label={t("Fotografias", "Photos")} key={variant.sku} className={cn("fade snap lg:grid lg:gap-1 lg:overflow-visible", shots.length + (variant.video ? 1 : 0) > 1 ? "lg:grid-cols-2" : "lg:grid-cols-1")}>
          {shots.map((shot, i) => (
            <button key={shot.src} type="button" onClick={() => setZoom(i)} className={cn("shot aspect-[4/5] w-[88vw] cursor-zoom-in bg-[#e4dccb] lg:w-auto", shots.length === 1 && "w-full lg:aspect-auto lg:h-[calc(100dvh-var(--bar))]", shots.length > 1 && shots.length % 2 === 1 && i === 0 && "lg:col-span-2")}>
              <Img src={shot.src} alt={pick(lang, shot.alt)} eager={i === 0} sizes="(min-width:1024px) 40vw, 90vw" className={fit(shot)} />
              <span className="absolute bottom-3 left-4 text-sm text-[#0b0a08]">{viewName(shot.view, t)}</span>
              <span className="sr-only">. {t("Ampliar", "Enlarge")}</span>
            </button>
          ))}
          {variant.video && <div className="relative aspect-[4/5] w-[88vw] lg:w-auto"><Film src={variant.video} className="size-full object-cover" /></div>}
        </section>

        <section className="pad py-8 lg:px-10 lg:py-12">
          <div className="flex flex-col gap-7 lg:sticky lg:top-[calc(var(--bar)+2rem)]">
            <div>
              <h1 className="bone bone-md">{product.name}</h1>
              <p className="lead mt-3"><Price mzn={product.price} was={product.compareAt} /></p>
            </div>

            <fieldset>
              <legend className="mb-2">{t("Cor", "Colour")}: <strong>{pick(lang, variant.name)}</strong></legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button key={v.sku} type="button" aria-pressed={v.sku === variant.sku} onClick={() => choose(v.sku)} className={cn("relative size-16 cursor-pointer border bg-[#e4dccb]", v.sku === variant.sku ? "border-2 border-[var(--fg)]" : "line")}>
                    {v.images[0] ? <Img src={v.images[0].src} alt="" sizes="64px" className="object-contain p-1" /> : <span className="absolute inset-1" style={{ background: v.hex }} />}
                    <span className="sr-only">{pick(lang, v.name)}{v.soldOut && `, ${t("esgotado", "sold out")}`}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {product.sizes.length > 0 && (
              <fieldset ref={sizes}>
                <legend className="mb-2">{t("Tamanho", "Size")}{size && <>: <strong>{size}</strong></>}</legend>
                <div className="grid grid-cols-5 gap-2">
                  {product.sizes.map((s) => (
                    <button key={s} type="button" disabled={out(s)} aria-pressed={size === s} onClick={() => { setSize(s); setQty(1); setWarn(false); setAdded(false); }} className="chip justify-center">{s}</button>
                  ))}
                </div>
                <p role="status" className="min-h-6 pt-1.5 text-sm">
                  {warn ? <strong>{t("Escolhe um tamanho.", "Choose a size.")}</strong> : size && count !== undefined && count > 0 ? (count <= 3 ? t(`Restam ${count}.`, `${count} left.`) : t(`${count} disponíveis.`, `${count} available.`)) : ""}
                </p>
                {product.sizeChart.length > 0 && <button type="button" onClick={() => setGuide(true)} className="link min-h-11 text-sm">{t("Guia de tamanhos", "Size guide")}</button>}
              </fieldset>
            )}

            <div ref={actions}>
              {canBuy ? (
                <div className="flex flex-col gap-2.5">
                  <div className="mb-3 flex items-end justify-between gap-4">
                    <div role="group" aria-label={t("Quantidade", "Quantity")}><p className="mb-2" aria-hidden="true">{t("Quantidade", "Quantity")}</p><Stepper value={qty} max={most} onChange={(n) => { setQty(n); setAdded(false); }} /></div>
                    {qty > 1 && product.price !== null && <p className="pb-2.5">Total: <strong className="num"><Price mzn={product.price * qty} /></strong></p>}
                  </div>
                  <button type="button" onClick={add} className="btn">{added ? t("NO CARRINHO. JUNTAR MAIS", "IN YOUR BAG. ADD MORE") : "ADD TO BAG"}</button>
                  {instagram ? (
                    <InstagramBuy key={`${variant.sku}${size}${qty}`} label="BUY NOW" ready={ready} className="btn-ghost" lines={[{ name: product.name, color: pick(lang, variant.name), size, qty }]} total={(product.price ?? 0) * qty} />
                  ) : (
                    <button type="button" onClick={buy} className="btn btn-ghost">BUY NOW</button>
                  )}
                </div>
              ) : product.status === "archived" ? (
                <p className="lead">{t("Esta peça está no arquivo. Já não se vende.", "This piece is in the archive. It’s no longer for sale.")}</p>
              ) : (
                <div className="flex flex-col gap-5">
                  <p className="lead">{product.soldOut || (allOut && product.status === "live") ? t("Esgotado nesta cor.", "Sold out in this colour.") : opens || t("Ainda não está à venda.", "Not on sale yet.")}</p>
                  <Notify topic={`product:${product.id}`} label={t("Avisem-me quando houver", "Tell me when I can get it")} />
                </div>
              )}
              <div className="mt-2 flex gap-6"><FavButton id={product.id} name={product.name} /><Share title={product.name} /></div>
            </div>

            {children}
          </div>
        </section>
      </div>

      {canBuy && (
        <div className={cn("tone tone-ink fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-transform duration-300 lg:hidden", docked ? "translate-y-0" : "pointer-events-none translate-y-full")} inert={!docked}>
          <p className="min-w-0 flex-1 text-sm leading-tight"><span className="block truncate font-semibold">{product.name}</span><Price mzn={product.price} />{size && `, ${size}`}</p>
          <button type="button" onClick={add} className="btn !min-h-12 !px-5">{product.sizes.length && !size ? t("Escolher tamanho", "Choose size") : "ADD TO BAG"}</button>
        </div>
      )}
      <Zoom shots={shots} at={zoom} setAt={setZoom} />
      {product.sizeChart.length > 0 && <SizeGuide product={product} open={guide} close={() => setGuide(false)} />}
    </div>
  );
}
