import type { Entity, Lang, Text3 } from "./types.ts";

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9$]+/g, " ").trim();

export const pick = (t: Text3 | undefined, lang: Lang) => (t ? (t[lang] ?? t.en) : "");
export const translated = (e: Entity, lang: Lang) => (lang === "en" ? undefined : e.tr?.[lang]);
/** Listas, atividades e guias têm nome próprio da app: mostra-se traduzido. */
export const title = (e: Entity, lang: Lang) =>
  ["checklist", "activity", "guide"].includes(e.type) ? (translated(e, lang) ?? e.name) : e.name;

export const money = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
export function moneyRange(m: [number, number | null] | null | undefined, lang: Lang): string {
  if (!m) return "";
  const [a, b] = m;
  if (b === null) return `${money(a)}+`;
  if (a === b) return money(a);
  if (a === 0) return `${{ pt: "até", en: "up to", es: "hasta" }[lang]} ${money(b)}`;
  return `${money(a)} – ${money(b)}`;
}
