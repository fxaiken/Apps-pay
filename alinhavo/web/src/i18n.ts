export type Lang = "pt" | "en";
let lang: Lang = typeof navigator !== "undefined" && !navigator.language.toLowerCase().startsWith("pt") ? "en" : "pt";
export const setLang = (l: Lang) => { lang = l; if (typeof document !== "undefined") document.documentElement.lang = l; };
export const getLang = (): Lang => lang;
/** Textos nas duas línguas, lado a lado. */
export const t = (pt: string, en: string): string => (lang === "pt" ? pt : en);
