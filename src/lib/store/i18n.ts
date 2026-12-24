import type { Bi, Currency, Lang, Shot } from "./types";

export const pick = (lang: Lang, text: Bi | undefined): string => (text ? text[lang] || text.pt || text.en : "");
export const tx = (lang: Lang) => (pt: string, en: string) => (lang === "pt" ? pt : en);
export const href = (lang: Lang, path: string) => (lang === "en" ? `/en${path === "/" ? "" : path}` || "/en" : path);
/** Frente e costas mostram a peça inteira; detalhe e lifestyle enchem a moldura. */
export const fit = (shot: Shot) => (shot.src.endsWith(".svg") ? "object-contain p-[14%]" : shot.view === "front" || shot.view === "back" ? "object-contain p-[3%]" : "object-cover");
export const locale = (lang: Lang) => (lang === "pt" ? "pt-PT" : "en-GB");

export type Rates = Partial<Record<Currency, number>>;

/** MZN é a moeda em que se cobra; as outras são só uma conversão indicativa. */
export function money(mzn: number, lang: Lang = "pt", currency: Currency = "MZN", rates: Rates = {}): string {
  const rate = currency === "MZN" ? 1 : rates[currency];
  if (!rate || currency === "MZN") return `${String(Math.round(mzn)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === "pt" ? "." : ",")} MZN`;
  return new Intl.NumberFormat(locale(lang), { style: "currency", currency }).format(mzn * rate);
}

/** Datas sempre na hora de Maputo, para servidor e navegador mostrarem o mesmo. */
export function day(iso: string, lang: Lang, time = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "Africa/Maputo" }).format(date);
}

export const TYPES: Record<string, Bi> = {
  tshirt: { pt: "T-shirts", en: "T-shirts" },
  cap: { pt: "Bonés", en: "Caps" },
  top: { pt: "Camisolas", en: "Knits & tops" },
  hoodie: { pt: "Hoodies", en: "Hoodies" },
  trousers: { pt: "Calças", en: "Trousers" },
  accessory: { pt: "Acessórios", en: "Accessories" },
};

export const ARTICLES: Record<string, Bi> = {
  campaign: { pt: "Campanhas", en: "Campaigns" },
  playlist: { pt: "Playlists", en: "Playlists" },
  backstage: { pt: "Bastidores", en: "Backstage" },
  collab: { pt: "Colaborações", en: "Collaborations" },
  event: { pt: "Eventos", en: "Events" },
  film: { pt: "Filmes", en: "Films" },
  editorial: { pt: "Fotografia", en: "Photography" },
  interview: { pt: "Entrevistas", en: "Interviews" },
  story: { pt: "Histórias das coleções", en: "Collection stories" },
  news: { pt: "Notícias", en: "News" },
  exclusive: { pt: "Exclusivos", en: "Exclusives" },
};

export function countryName(code: string, lang: Lang): string {
  try {
    return new Intl.DisplayNames([lang === "pt" ? "pt-PT" : "en-GB"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
