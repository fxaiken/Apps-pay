import { X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { t } from "./i18n";
import { pushBack } from "./native";
import { assetUrl } from "./store";

let show: (m: string) => void = () => {};
export const toast = (m: string) => show(m);
export function Toaster() {
  const [m, set] = useState(""), [on, setOn] = useState(false);
  useEffect(() => { let h = 0; show = (x) => { set(x); setOn(true); clearTimeout(h); h = window.setTimeout(() => setOn(false), 3200); }; }, []);
  return <div className={"toast" + (on ? " on" : "")} role="status">{m}</div>;
}

export function useBack(active: boolean, fn: () => void) {
  const ref = useRef(fn);
  useEffect(() => { ref.current = fn; });
  useEffect(() => (active ? pushBack(() => ref.current()) : undefined), [active]);
}

export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  useBack(true, onClose);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"sheet" + (tall ? " tall" : "")} role="dialog" aria-label={title}>
        <header><h2>{title}</h2><button className="icon" aria-label={t("Fechar", "Close")} onClick={onClose}><X /></button></header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
export function Page({ title, onBack, action, children }: { title: string; onBack?: () => void; action?: ReactNode; children: ReactNode }) {
  useBack(!!onBack, onBack ?? (() => {}));
  return (
    <section className="page">
      <header className="bar">{onBack ? <button className="icon" aria-label={t("Voltar", "Back")} onClick={onBack}>←</button> : <span className="icon" />}<h1>{title}</h1><span className="bar-act">{action}</span></header>
      <div className="scroll">{children}</div>
    </section>
  );
}

export function AssetImg({ id, alt = "", className, style }: { id: string; alt?: string; className?: string; style?: CSSProperties }) {
  const [u, set] = useState("");
  useEffect(() => { let on = true; set(""); if (id) void assetUrl(id).then((x) => on && set(x)); return () => { on = false; }; }, [id]);
  return u ? <img src={u} alt={alt} className={className} style={style} draggable={false} /> : <span className={"ph " + (className ?? "")} style={style} />;
}

/** Fita métrica: arrasta-se a fita e lê-se o valor na agulha. */
export function Tape({ label, value, min, max, step = 1, unit = "", onChange, onEnd }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; onEnd?: () => void }) {
  const drag = useRef<{ x: number; v: number } | null>(null);
  const PX = 9, clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const span = Math.round((max - min) / step), at = (value - min) / step;
  const from = Math.max(0, Math.floor(at) - 26), ticks = Array.from({ length: Math.min(span, Math.ceil(at) + 26) - from + 1 }, (_, i) => from + i);
  return (
    <div className="tape-wrap">
      <span className="tape-label">{label}</span>
      <div className="tape" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, v: value }; }}
        onPointerMove={(e) => { const d = drag.current; if (d) onChange(clamp(d.v - ((e.clientX - d.x) / PX) * step)); }}
        onPointerUp={() => { if (drag.current) { drag.current = null; onEnd?.(); } }} onPointerCancel={() => { drag.current = null; onEnd?.(); }}
        onKeyDown={(e) => { const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (s) { onChange(clamp(value + s * step)); onEnd?.(); } }}>
        {ticks.map((i) => <i key={i} className={i % 10 === 0 ? "ten" : i % 5 === 0 ? "five" : ""} style={{ transform: `translateX(${(i - at) * PX}px)` }}>{i % 10 === 0 && <b>{Math.round((min + i * step) * 100) / 100}</b>}</i>)}
        <span className="needle" />
      </div>
      <output>{Math.round(value * 100) / 100}{unit}</output>
    </div>
  );
}

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export function Tabs<T extends string>({ value, items, onChange }: { value: T; items: [T, string][]; onChange: (v: T) => void }) {
  return <div className="tabs" role="tablist">{items.map(([k, n]) => <button key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
}
export const Chips = <T extends string>({ value, items, onChange }: { value: T; items: [T, string][]; onChange: (v: T) => void }) => <div className="chips">{items.map(([k, n]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>;
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => <div className="empty"><h3>{title}</h3><p>{text}</p>{children}</div>;

export function FileButton({ children, onPick, multiple, className = "btn", accept = "image/*", label }: { children: ReactNode; onPick: (f: File[]) => void; multiple?: boolean; className?: string; accept?: string; label?: string }) {
  return <label className={className} aria-label={label}>{children}<input type="file" accept={accept} multiple={multiple} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onPick(f); }} /></label>;
}
/** Botão que pede um segundo toque antes de apagar. */
export function Confirm({ children, onYes, className = "btn danger" }: { children: ReactNode; onYes: () => void; className?: string }) {
  const [ask, set] = useState(false);
  useEffect(() => { if (!ask) return; const h = setTimeout(() => set(false), 3000); return () => clearTimeout(h); }, [ask]);
  return <button className={className} onClick={() => (ask ? onYes() : set(true))}>{ask ? t("Toca outra vez para apagar", "Tap again to delete") : children}</button>;
}
