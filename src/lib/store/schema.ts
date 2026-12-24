import type { Kind, Kinds } from "./types";

export type FieldDef = { key: string; label: string; help?: string } & (
  | { type: "text" | "area" | "bi" | "biarea" | "bool" | "date" | "color" | "image" | "url" | "strings"; required?: boolean }
  | { type: "int" | "decimal"; nullable?: boolean; min?: number; max?: number }
  | { type: "select"; options: [string, string][] }
  | { type: "multi"; options: [string, string][] }
  | { type: "ref"; of: Kind }
  | { type: "refs"; of: Kind }
  | { type: "list"; item: string; fields: FieldDef[]; defaults?: Record<string, unknown> }
);

const VIEWS: [string, string][] = [["front", "Frente"], ["back", "Costas"], ["detail", "Detalhe"], ["lifestyle", "Lifestyle"]];
const SHOT: FieldDef[] = [
  { key: "src", label: "Fotografia", type: "image" },
  { key: "view", label: "Vista", type: "select", options: VIEWS },
  { key: "alt", label: "Descrição para quem não vê a imagem", type: "bi" },
];
const VIDEO = "Endereço de um ficheiro .mp4 (sem som). Os vídeos têm de estar alojados fora do site.";

interface Schema {
  title: string;
  one: string;
  idLabel: string;
  help?: string;
  perm: "content" | "marketing" | "settings";
  name: string;
  path?: string;
  fields: FieldDef[];
}

export const SCHEMAS: Record<Kind, Schema> = {
  product: {
    title: "Produtos", one: "Produto", idLabel: "Endereço (/shop/…)", perm: "content", name: "name", path: "/shop/",
    help: "O SKU de cada cor é o que aparece nas encomendas e nos links antigos. Não o mudes depois de vender.",
    fields: [
      { key: "name", label: "Nome", type: "text", required: true },
      { key: "type", label: "Peça", type: "select", options: [["tshirt", "T-shirt"], ["cap", "Boné"], ["top", "Camisola"], ["hoodie", "Hoodie"], ["trousers", "Calças"], ["accessory", "Acessório"]] },
      { key: "collection", label: "Coleção", type: "ref", of: "collection" },
      { key: "status", label: "Estado", type: "select", options: [["live", "À venda"], ["soon", "Brevemente (visível, sem compra)"], ["draft", "Rascunho (escondido)"], ["archived", "Arquivo"]] },
      { key: "price", label: "Preço em meticais", type: "int", nullable: true, min: 1, max: 10_000_000, help: "Vazio = preço por anunciar; não se pode comprar." },
      { key: "compareAt", label: "Preço anterior (só em promoção real)", type: "int", nullable: true, min: 1, max: 10_000_000 },
      { key: "description", label: "Descrição", type: "biarea" },
      {
        key: "variants", label: "Cores", type: "list", item: "Cor", defaults: { hex: "#111111" },
        fields: [
          { key: "sku", label: "SKU", type: "text", required: true },
          { key: "name", label: "Nome da cor", type: "bi" },
          { key: "hex", label: "Cor", type: "color" },
          { key: "soldOut", label: "Esgotada", type: "bool" },
          { key: "images", label: "Fotografias desta cor", type: "list", item: "Fotografia", fields: SHOT, defaults: { view: "front" } },
          { key: "video", label: "Vídeo", type: "url", help: VIDEO },
        ],
      },
      { key: "sizes", label: "Tamanhos", type: "strings", help: "Separados por vírgula: S, M, L" },
      {
        key: "sizeChart", label: "Tabela de medidas (cm)", type: "list", item: "Tamanho",
        fields: [
          { key: "size", label: "Tamanho", type: "text", required: true }, { key: "chest", label: "Peito", type: "decimal", nullable: true, min: 0, max: 300 }, { key: "length", label: "Comprimento", type: "decimal", nullable: true, min: 0, max: 300 },
          { key: "shoulder", label: "Ombro", type: "decimal", nullable: true, min: 0, max: 300 }, { key: "sleeve", label: "Manga", type: "decimal", nullable: true, min: 0, max: 300 },
        ],
      },
      { key: "fabric", label: "Tecido", type: "biarea" }, { key: "fit", label: "Corte e modelagem", type: "biarea" }, { key: "care", label: "Lavagem", type: "biarea" },
      { key: "pairs", label: "Combina com", type: "refs", of: "product" },
      { key: "releasedAt", label: "Lançado em", type: "date" },
      { key: "membersOnly", label: "Só para membros", type: "bool" },
    ],
  },
  collection: {
    title: "Coleções", one: "Coleção", idLabel: "Endereço (/collections/…)", perm: "content", name: "name", path: "/collections/",
    fields: [
      { key: "name", label: "Nome", type: "text", required: true }, { key: "season", label: "Temporada", type: "text", help: "Ex.: 01. Vazio se não tiver." },
      { key: "status", label: "Estado", type: "select", options: [["live", "Ativa"], ["soon", "Brevemente"], ["archived", "Arquivo"], ["draft", "Rascunho (escondida)"]] },
      { key: "tagline", label: "Frase", type: "bi" }, { key: "story", label: "História", type: "biarea", help: "O primeiro parágrafo aparece em destaque." },
      { key: "cover", label: "Fotografia de capa", type: "image", help: "Sem fotografia usa-se o cartaz desenhado." }, { key: "video", label: "Vídeo de capa", type: "url", help: VIDEO },
      { key: "gallery", label: "Galeria", type: "list", item: "Fotografia", fields: SHOT, defaults: { view: "lifestyle" } },
      { key: "art", label: "Composição da página e cartaz", type: "select", options: [["afterhours", "After Hours"], ["bunny", "Bunny Club"], ["champion", "World Champion"], ["girls", "Girls"], ["girlsbunny", "Girls Bunny Club"], ["paradise", "Paradise"], ["special", "Special Episodes"], ["archive", "Arquivo"]] },
      { key: "bg", label: "Cor de fundo", type: "color" }, { key: "fg", label: "Cor do texto", type: "color", help: "Tem de se ler bem sobre o fundo." }, { key: "accent", label: "Cor 1", type: "color" }, { key: "accent2", label: "Cor 2", type: "color" },
    ],
  },
  episode: {
    title: "Episódios", one: "Episódio", idLabel: "Endereço (/episodes/…)", perm: "content", name: "title", path: "/episodes/",
    help: "Um episódio com data abre sozinho a essa hora. Até lá, os artigos dele não se podem comprar.",
    fields: [
      { key: "title", label: "Nome", type: "bi", required: true }, { key: "collection", label: "Coleção", type: "ref", of: "collection" },
      { key: "kind", label: "Tipo", type: "select", options: [["episode", "Episódio"], ["special", "Episódio especial"]] }, { key: "number", label: "Número", type: "text" },
      { key: "status", label: "Estado", type: "select", options: [["soon", "Brevemente"], ["available", "Disponível"], ["soldout", "Esgotado"], ["draft", "Rascunho (escondido)"]] },
      { key: "date", label: "Data e hora de lançamento", type: "date" }, { key: "membersAt", label: "Acesso antecipado para membros a partir de", type: "date" },
      { key: "description", label: "Descrição", type: "biarea" }, { key: "products", label: "Artigos", type: "refs", of: "product" },
      { key: "hideProducts", label: "Esconder os artigos até abrir", type: "bool" }, { key: "secret", label: "Episódio secreto (só membros o veem)", type: "bool" },
      { key: "cover", label: "Capa", type: "image" }, { key: "trailer", label: "Trailer", type: "url", help: VIDEO },
    ],
  },
  article: {
    title: "NIGHTRAID World", one: "Artigo", idLabel: "Endereço (/world/…)", perm: "content", name: "title", path: "/world/",
    fields: [
      { key: "title", label: "Título", type: "bi", required: true },
      { key: "kind", label: "Secção", type: "select", options: [["campaign", "Campanha"], ["playlist", "Playlist"], ["backstage", "Bastidores"], ["collab", "Colaboração"], ["event", "Evento"], ["film", "Filme"], ["editorial", "Fotografia"], ["interview", "Entrevista"], ["story", "História de coleção"], ["news", "Notícia"], ["exclusive", "Exclusivo"]] },
      { key: "status", label: "Estado", type: "select", options: [["draft", "Rascunho"], ["live", "Publicado"]] }, { key: "date", label: "Data", type: "date" },
      { key: "intro", label: "Entrada", type: "biarea" }, { key: "body", label: "Texto", type: "biarea", help: "Uma linha em branco separa parágrafos." },
      { key: "cover", label: "Capa", type: "image" }, { key: "images", label: "Fotografias", type: "list", item: "Fotografia", fields: SHOT, defaults: { view: "lifestyle" } },
      { key: "embed", label: "Link do Spotify ou YouTube", type: "url" }, { key: "collection", label: "Coleção", type: "ref", of: "collection" }, { key: "membersOnly", label: "Só para membros", type: "bool" },
    ],
  },
  landing: {
    title: "Landing pages", one: "Landing page", idLabel: "Endereço (/drop/…)", perm: "marketing", name: "title", path: "/drop/",
    help: "Antes da hora de início mostra a contagem e a lista de espera; depois mostra os artigos.",
    fields: [
      { key: "title", label: "Título", type: "bi", required: true }, { key: "body", label: "Texto", type: "biarea" }, { key: "cover", label: "Imagem", type: "image" },
      { key: "products", label: "Artigos", type: "refs", of: "product" }, { key: "episode", label: "Episódio (lista de espera)", type: "ref", of: "episode" },
      { key: "startsAt", label: "Início", type: "date" }, { key: "endsAt", label: "Fim", type: "date" }, { key: "status", label: "Estado", type: "select", options: [["draft", "Rascunho"], ["live", "Publicada"]] },
    ],
  },
  banner: {
    title: "Banners", one: "Banner", idLabel: "Identificador", perm: "marketing", name: "text", help: "Aparece o primeiro banner ativo, por cima do menu.",
    fields: [{ key: "text", label: "Texto", type: "bi", required: true }, { key: "href", label: "Link interno (ex.: /episodes)", type: "text" }, { key: "startsAt", label: "Início", type: "date" }, { key: "endsAt", label: "Fim", type: "date" }, { key: "active", label: "Ativo", type: "bool" }],
  },
  promo: {
    title: "Promoções", one: "Código", idLabel: "Código que o cliente escreve", perm: "marketing", name: "id",
    fields: [
      { key: "type", label: "Tipo", type: "select", options: [["percent", "Percentagem"], ["fixed", "Valor em meticais"], ["shipping", "Portes grátis"]] }, { key: "value", label: "Valor", type: "int", min: 0, max: 10_000_000 },
      { key: "minimum", label: "Compra mínima (MZN)", type: "int", min: 0, max: 10_000_000 }, { key: "startsAt", label: "Início", type: "date" }, { key: "endsAt", label: "Fim", type: "date" },
      { key: "maxUses", label: "Limite de utilizações", type: "int", nullable: true, min: 1, max: 1_000_000 }, { key: "active", label: "Ativo", type: "bool" },
    ],
  },
  zone: {
    title: "Entregas", one: "Destino", idLabel: "Identificador", perm: "settings", name: "region", help: "Para vender noutro país, cria um destino com o código desse país.",
    fields: [
      { key: "country", label: "País (código de duas letras: MZ, PT, ZA)", type: "text", required: true }, { key: "region", label: "Destino", type: "text", required: true }, { key: "fee", label: "Portes (MZN)", type: "int", min: 0, max: 10_000_000 },
      { key: "eta", label: "Prazo de entrega", type: "bi", help: "Ex.: 2 a 4 dias úteis. Vazio = não se mostra prazo." }, { key: "taxNote", label: "Nota sobre impostos", type: "bi" }, { key: "active", label: "Ativo", type: "bool" },
    ],
  },
  benefit: {
    title: "Members Club", one: "Benefício", idLabel: "Identificador", perm: "marketing", name: "title", help: "Ativa só o que a marca cumpre mesmo.",
    fields: [{ key: "title", label: "Título", type: "bi", required: true }, { key: "text", label: "Texto", type: "biarea" }, { key: "active", label: "Ativo", type: "bool" }],
  },
  settings: {
    title: "Definições", one: "Definições", idLabel: "Identificador", perm: "settings", name: "id", path: "/",
    fields: [
      { key: "heroEpisode", label: "NOW PLAYING: episódio em destaque", type: "ref", of: "episode" }, { key: "nextEpisode", label: "COMING NEXT: episódio seguinte", type: "ref", of: "episode" }, { key: "intro", label: "Animação de entrada", type: "bool" },
      { key: "blackout", label: "MODO BLACKOUT", type: "bool", help: "A página inicial passa a mostrar só o logótipo, a contagem e a inscrição. Loja, apoio e contas continuam acessíveis." },
      { key: "blackoutEndsAt", label: "Fim do blackout", type: "date", help: "Vazio = até desligares." }, { key: "blackoutText", label: "Mensagem do blackout", type: "bi" }, { key: "blackoutEpisode", label: "Episódio que aparece quando o blackout acaba", type: "ref", of: "episode" },
      { key: "languages", label: "Línguas", type: "multi", options: [["pt", "Português"], ["en", "Inglês"]] }, { key: "currencies", label: "Moedas", type: "multi", options: [["MZN", "MZN"], ["EUR", "EUR"], ["USD", "USD"]], help: "A cobrança é sempre em MZN." },
      { key: "supportEmail", label: "Email de apoio", type: "text" }, { key: "whatsapp", label: "WhatsApp", type: "text" },
      { key: "instagram", label: "Instagram", type: "url" }, { key: "tiktok", label: "TikTok", type: "url" }, { key: "spotify", label: "Spotify", type: "url" }, { key: "youtube", label: "YouTube", type: "url" },
    ],
  },
};

export const isKind = (value: string): value is Kind => Object.hasOwn(SCHEMAS, value);

const EMPTY: Record<FieldDef["type"], () => unknown> = {
  text: () => "", area: () => "", bi: () => ({ pt: "", en: "" }), biarea: () => ({ pt: "", en: "" }), bool: () => false, date: () => "", color: () => "#111111", image: () => "", url: () => "", strings: () => [],
  int: () => 0, decimal: () => 0, select: () => "", multi: () => [], ref: () => "", refs: () => [], list: () => [],
};

export function blank(fields: FieldDef[], defaults: Record<string, unknown> = {}): Record<string, unknown> {
  return Object.fromEntries(fields.map((f) => [f.key, defaults[f.key] ?? ("nullable" in f && f.nullable ? null : f.type === "select" ? f.options[0][0] : EMPTY[f.type]())]));
}

/** Imagens: carregadas no painel, incluídas no site ou da loja Shopify da marca. */
const IMAGE = /^(?:\/(?:media|products|brand|loja)\/[\w./-]+|https:\/\/cdn\.shopify\.com\/s\/files\/1\/0855\/0429\/5156\/[^\s"'<>]+)$/;
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Valida e limpa o que vem do painel: só passam os campos do esquema, com o tipo certo. */
function cleanFields(fields: FieldDef[], input: unknown, where: string, errors: string[]): Record<string, unknown> {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = source[f.key];
    const label = where ? `${where}, ${f.label}` : f.label;
    switch (f.type) {
      case "text": out[f.key] = str(v, 300); break;
      case "area": out[f.key] = str(v, 20_000); break;
      case "bi": case "biarea": {
        const both = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
        out[f.key] = { pt: str(both.pt, 20_000), en: str(both.en, 20_000) };
        break;
      }
      case "bool": out[f.key] = v === true; break;
      case "color": {
        const c = str(v, 7);
        if (!/^#[0-9a-f]{6}$/i.test(c)) errors.push(`${label}: usa uma cor no formato #rrggbb.`);
        out[f.key] = c;
        break;
      }
      case "date": {
        const d = str(v, 40);
        if (d && Number.isNaN(Date.parse(d))) errors.push(`${label}: data inválida.`);
        out[f.key] = d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : "";
        break;
      }
      case "url": {
        const u = str(v, 600);
        if (u && !/^(?:https:\/\/|\/(?!\/))[^\s"'<>]+$/.test(u)) errors.push(`${label}: tem de começar por https://`);
        out[f.key] = u;
        break;
      }
      case "image": {
        const u = str(v, 600);
        if (u && !IMAGE.test(u)) errors.push(`${label}: carrega a imagem no painel em vez de usar um link externo.`);
        out[f.key] = u;
        break;
      }
      case "int": case "decimal": {
        const n = v === "" || v === null || v === undefined ? null : Number(v);
        if (n === null) {
          if (!f.nullable) errors.push(`${label}: falta o número.`);
          out[f.key] = f.nullable ? null : 0;
        } else {
          if (!Number.isFinite(n) || (f.type === "int" && !Number.isInteger(n)) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) errors.push(`${label}: número inválido.`);
          out[f.key] = n;
        }
        break;
      }
      case "select":
        if (!f.options.some(([o]) => o === v)) errors.push(`${label}: escolhe uma opção.`);
        out[f.key] = v;
        break;
      case "multi": out[f.key] = f.options.map(([o]) => o).filter((o) => Array.isArray(v) && v.includes(o)); break;
      case "strings": case "refs": out[f.key] = Array.isArray(v) ? [...new Set(v.map((x) => str(x, 100)).filter(Boolean))].slice(0, 200) : []; break;
      case "ref": out[f.key] = str(v, 100); break;
      case "list": out[f.key] = (Array.isArray(v) ? v.slice(0, 60) : []).map((item, i) => cleanFields(f.fields, item, `${f.item} ${i + 1}`, errors)); break;
    }
    if ("required" in f && f.required) {
      const value = out[f.key] as string | { pt: string; en: string };
      if (typeof value === "string" ? !value : !value.pt && !value.en) errors.push(`${label}: é obrigatório.`);
    }
  }
  return out;
}

export function cleanDoc<K extends Kind>(kind: K, id: string, input: unknown): { doc: Kinds[K]; errors: string[] } {
  const errors: string[] = [];
  const doc = { ...cleanFields(SCHEMAS[kind].fields, input, "", errors), id } as unknown as Kinds[K];
  if (kind === "promo" ? !/^[A-Z0-9-]{3,30}$/.test(id) : !SLUG.test(id)) errors.push(kind === "promo" ? "Código: usa 3 a 30 letras maiúsculas, números ou hífens." : "Endereço: usa só letras minúsculas, números e hífens.");
  if (kind === "product") {
    const p = doc as Kinds["product"];
    const skus = p.variants.map((v) => v.sku);
    if (!skus.length) errors.push("Cores: junta pelo menos uma.");
    if (new Set(skus).size !== skus.length || skus.some((s) => !/^[\w-]+$/.test(s))) errors.push("SKU: tem de ser único e só com letras, números e hífens.");
    if (p.status === "live" && p.price === null) errors.push("Para estar à venda, o artigo precisa de preço.");
    if (p.status === "live" && p.variants.some((v) => !v.images.some((i) => i.src))) errors.push("Para estar à venda, cada cor precisa de uma fotografia.");
    p.variants.forEach((v) => (v.images = v.images.filter((i) => i.src)));
  }
  if (kind === "zone") {
    const z = doc as Kinds["zone"];
    z.country = z.country.toUpperCase();
    if (!/^[A-Z]{2}$/.test(z.country)) errors.push("País: usa o código de duas letras.");
  }
  if (kind === "promo" && (doc as Kinds["promo"]).type === "percent" && (doc as Kinds["promo"]).value > 100) errors.push("Percentagem: no máximo 100.");
  if (kind === "banner" && (doc as Kinds["banner"]).href && !/^\/(?!\/)/.test((doc as Kinds["banner"]).href)) errors.push("Link: tem de começar por /");
  if (kind === "settings") {
    const s = doc as Kinds["settings"];
    if (!s.languages.length) s.languages = ["pt"];
    if (!s.currencies.includes("MZN")) s.currencies = ["MZN", ...s.currencies];
  }
  return { doc, errors };
}
