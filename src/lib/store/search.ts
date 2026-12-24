import type { ProductView } from "./content";
import { TYPES } from "./i18n";
import type { Collection } from "./types";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TYPE_WORDS: Record<string, string> = {
  tshirt: "t-?shirts?|tees?|camisetas?", cap: "bones?|caps?|hats?|chapeus?", top: "camisolas?|quarter-?zips?|malhas?|tops?|knits?",
  hoodie: "hoodies?|sweats?", trousers: "calcas?|trousers|pants", accessory: "acessorios?|accessor(?:y|ies)",
};
const COLOR_WORDS: [RegExp, string][] = [
  [/\b(pret[oa]s?|black|negr[oa]s?)\b/, "preto"], [/\b(branc[oa]s?|white)\b/, "branco"], [/\b(vermelh[oa]s?|red)\b/, "vermelho"], [/\b(azul|azuis|blue)\b/, "azul"],
  [/\b(verdes?|green)\b/, "verde"], [/\b(cremes?|cream|bege)\b/, "creme"], [/\b(cinzent[oa]s?|cinzas?|gr[ae]y)\b/, "cinzento"], [/\b(rosas?|pink)\b/, "rosa"], [/\b(rox[oa]s?|purple)\b/, "roxo"],
];
const FILLER = /\b(quero|procuro|um|uma|uns|umas|de|do|da|para|com|em|cor|tamanho|size|i|want|a|an|the|in|for|with|looking|me|mostra|show|algo|something|e|and|ou|or|mzn|meticais|mt)\b/g;

export interface Parsed {
  types: string[];
  colors: string[];
  size: string;
  max: number | null;
  min: number | null;
  words: string[];
}

/** Lê frases como "t-shirt preta tamanho M até 3500" sem depender de IA. */
export function parseQuery(query: string): Parsed {
  let q = ` ${plain(query)} `;
  const take = (re: RegExp) => {
    const m = re.exec(q);
    if (m) q = q.replace(m[0], " ");
    return m;
  };
  const num = (s?: string) => (s ? Number(s.replace(/[.,\s]/g, "")) : null);
  const max = num(take(/\b(?:ate|abaixo de|menos de|under|below|max(?:imo)?|less than)\s*(\d[\d.,]*)/)?.[1]);
  const min = num(take(/\b(?:acima de|mais de|desde|over|above|more than)\s*(\d[\d.,]*)/)?.[1]);
  const types = Object.keys(TYPE_WORDS).filter((k) => take(new RegExp(`\\b(?:${TYPE_WORDS[k]})\\b`)));
  const colors = COLOR_WORDS.filter(([re]) => take(re)).map(([, name]) => name);
  const size = take(/\b(xxl|xl|xs|s|m|l)\b/)?.[1]?.toUpperCase() ?? "";
  const words = q.replace(FILLER, " ").split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  return { types, colors, size, max, min, words };
}

export function searchProducts(products: ProductView[], collections: Collection[], query: string): ProductView[] {
  const p = parseQuery(query);
  return products.filter((product) => {
    if (p.types.length && !p.types.includes(product.type)) return false;
    if (p.colors.length && !product.variants.some((v) => p.colors.includes(plain(v.name.pt)))) return false;
    if (p.size && product.sizes.length && !product.sizes.includes(p.size)) return false;
    if (p.max !== null && (product.price === null || product.price > p.max)) return false;
    if (p.min !== null && (product.price === null || product.price < p.min)) return false;
    const collection = collections.find((c) => c.id === product.collection);
    const text = plain([product.name, product.description.pt, product.description.en, collection?.name, TYPES[product.type]?.pt, TYPES[product.type]?.en].join(" "));
    return p.words.every((w) => text.includes(w.replace(/s$/, "")));
  });
}

/** Sugestões: primeiro as combinações escolhidas pela equipa, depois a mesma coleção, depois outro tipo de peça. */
export function related(products: ProductView[], to: ProductView[], max = 4): ProductView[] {
  const own = new Set(to.map((p) => p.id));
  const score = (p: ProductView) =>
    (to.some((t) => t.pairs.includes(p.id)) ? 8 : 0) + (to.some((t) => t.collection && t.collection === p.collection) ? 4 : 0) + (to.some((t) => t.type !== p.type) ? 2 : 0) + (p.buyable ? 1 : 0);
  return products.filter((p) => !own.has(p.id) && p.status !== "archived" && !p.soldOut).sort((a, b) => score(b) - score(a)).slice(0, max);
}
