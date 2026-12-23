"use client";
import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import type { Entity, Status } from "@/lib/types";
import { useApp } from "./app-context";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Page({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-5 sm:px-6 lg:pb-14 lg:pt-9">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[1.9rem] font-bold leading-tight tracking-tight sm:text-4xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-[0.95rem] text-dim">{sub}</p>}</div>
        {action}
      </header>
      {children}
    </div>
  );
}
export const Card = ({ className, ...r }: React.HTMLAttributes<HTMLDivElement>) => <div className={cx("rounded-2xl bg-s1 p-4", className)} {...r} />;
export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={cx("mt-7", className)}><div className="mb-2.5 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-tight">{title}</h2>{action}</div>{children}</section>;
}
type BP = React.ButtonHTMLAttributes<HTMLButtonElement> & { v?: "primary" | "soft" | "ghost" | "danger"; small?: boolean };
export function Button({ v = "soft", small, className, type = "button", ...r }: BP) {
  return <button type={type} className={cx("inline-flex items-center justify-center gap-2 rounded-full font-semibold transition active:scale-[.97] disabled:pointer-events-none disabled:opacity-40", small ? "min-h-9 px-3.5 text-sm" : "min-h-11 px-5 text-[0.95rem]",
    v === "primary" && "bg-sun text-black", v === "soft" && "bg-s3 text-white hover:bg-s4", v === "ghost" && "text-pinkish hover:bg-s2", v === "danger" && "bg-red-500/15 text-red-300 hover:bg-red-500/25", className)} {...r} />;
}
export function Chip({ on, children, ...r }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return <button type="button" aria-pressed={!!on} className={cx("min-h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition", on ? "bg-white text-black" : "bg-s2 text-white/80 hover:bg-s3")} {...r}>{children}</button>;
}
export const Row = ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={cx("no-bar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0", className)}>{children}</div>;
export const Tag = ({ children, tone }: { children: React.ReactNode; tone?: "pink" | "blue" | "orange" | "violet" | "green" }) => (
  <span className={cx("inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium", !tone && "bg-white/8 text-white/75", tone === "pink" && "bg-pink-500/15 text-pink-300", tone === "blue" && "bg-sky-500/15 text-sky-300", tone === "orange" && "bg-orange-500/15 text-orange-300", tone === "violet" && "bg-violet-500/20 text-violet-300", tone === "green" && "bg-emerald-500/15 text-emerald-300")}>{children}</span>
);
export function Input({ label, className, ...r }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return <div className={className}><label htmlFor={id} className="mb-1 block text-sm text-dim">{label}</label><input id={id} className="field" {...r} /></div>;
}
export function Area({ label, className, ...r }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return <div className={className}><label htmlFor={id} className="mb-1 block text-sm text-dim">{label}</label><textarea id={id} className="field min-h-24 py-2.5" {...r} /></div>;
}
export function Select({ label, options, className, ...r }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: [string, string][] }) {
  const id = useId();
  return <div className={className}><label htmlFor={id} className="mb-1 block text-sm text-dim">{label}</label><select id={id} className="field" {...r}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>;
}
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-2xl border border-dashed border-white/12 px-4 py-6 text-center text-[0.95rem] text-dim">{children}</p>;
export function Bar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sun transition-[width] duration-500" style={{ width: `${v}%` }} /></div>;
}
export function useStatusLabel() {
  const { L } = useApp();
  return (s: Status) => ({ official: L("Confirmado oficialmente", "Officially confirmed", "Confirmado oficialmente"), gameplay: L("Verificado através de gameplay", "Verified through gameplay", "Verificado mediante gameplay"), community: L("Reportado pela comunidade", "Community reported", "Reportado por la comunidad"), unconfirmed: L("Não confirmado", "Unconfirmed", "No confirmado"), outdated: L("Desatualizado", "Outdated", "Desactualizado") })[s];
}
export function StatusBadge({ e }: { e: Pick<Entity, "st"> }) {
  const f = useStatusLabel();
  return <Tag tone={({ official: "blue", gameplay: "green", community: "violet", unconfirmed: "orange", outdated: undefined } as const)[e.st]}>{f(e.st)}</Tag>;
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const { L } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const cb = useRef(onClose);
  useEffect(() => { cb.current = onClose; });
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (!d.open) { d.showModal(); if (!d.contains(document.activeElement) || document.activeElement?.tagName === "BUTTON") d.focus(); }
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; d.close(); };
  }, []);
  return (
    <dialog ref={ref} tabIndex={-1} aria-label={title} onCancel={(e) => { e.preventDefault(); cb.current(); }} onClick={(e) => { if (e.target === ref.current) cb.current(); }}
      className={cx("sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-s1 p-0 text-white sm:inset-0 sm:m-auto sm:h-fit sm:rounded-3xl", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4"><h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label={L("Fechar", "Close", "Cerrar")} className="grid size-11 shrink-0 place-items-center rounded-full bg-s3 hover:bg-s4"><X size={19} /></button></div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
