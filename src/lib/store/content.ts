import "server-only";
import { cache } from "react";
import { getDb, run, rows } from "./db";
import { seed } from "./seed";
import type { Collection, Episode, Kind, Kinds, Product, Settings, Variant } from "./types";

type All = { [K in Kind]: Kinds[K][] };
const memo = globalThis as unknown as { nrDocs?: { at: number; all: All } };
const TTL = 5_000;

/** Todo o conteúdo editorial, com uma pequena cache em memória. */
export async function allDocs(): Promise<All> {
  if (memo.nrDocs && Date.now() - memo.nrDocs.at < TTL) return memo.nrDocs.all;
  if (!(await getDb())) return seed;
  const all: Record<Kind, unknown[]> = { product: [], collection: [], episode: [], article: [], landing: [], banner: [], promo: [], zone: [], benefit: [], settings: [] };
  for (const row of await rows("SELECT kind,data FROM docs ORDER BY sort, id")) all[row.kind as Kind]?.push(JSON.parse(String(row.data)));
  // O que vem da base de dados foi validado por cleanDoc() ao ser gravado.
  const typed = all as All;
  memo.nrDocs = { at: Date.now(), all: typed };
  return typed;
}

export async function saveDoc<K extends Kind>(kind: K, doc: Kinds[K]): Promise<void> {
  await run(
    `INSERT INTO docs VALUES(?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM docs WHERE kind=?),?)
     ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`,
    [kind, doc.id, JSON.stringify(doc), kind, new Date().toISOString()],
  );
  memo.nrDocs = undefined;
}

export async function deleteDoc(kind: Kind, id: string): Promise<void> {
  await run("DELETE FROM docs WHERE kind=? AND id=?", [kind, id]);
  memo.nrDocs = undefined;
}

export async function moveDoc(kind: Kind, id: string, step: 1 | -1): Promise<void> {
  const ids = (await rows("SELECT id FROM docs WHERE kind=? ORDER BY sort,id", [kind])).map((r) => String(r.id));
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  const db = await getDb();
  await db?.batch(ids.map((key, sort) => ({ sql: "UPDATE docs SET sort=? WHERE kind=? AND id=?", args: [sort, kind, key] })), "write");
  memo.nrDocs = undefined;
}

export type EpisodeState = "soon" | "members" | "available" | "soldout";

export interface EpisodeView extends Episode {
  state: EpisodeState;
  /** Artigos que podem ser mostrados agora. */
  items: ProductView[];
  concealed: boolean;
  col?: Collection;
}

export interface ProductView extends Product {
  /** Pode ser comprado agora, por esta pessoa. */
  buyable: boolean;
  /** Todas as cores esgotadas. */
  soldOut: boolean;
  episode?: { id: string; number: string; date: string };
  /** Quantidade por "sku:tamanho", só quando o stock é contado. */
  stock: Record<string, number>;
}

export interface Store {
  settings: Settings;
  collections: Collection[];
  products: ProductView[];
  episodes: EpisodeView[];
  docs: All;
  member: boolean;
}

const past = (iso: string, now: number) => Boolean(iso) && Date.parse(iso) <= now;

export const stockKey = (sku: string, size: string) => `${sku}:${size}`;

export function variantOut(product: Pick<ProductView, "sizes" | "stock">, variant: Variant): boolean {
  if (variant.soldOut) return true;
  const keys = product.sizes.length ? product.sizes : [""];
  return keys.every((size) => product.stock[stockKey(variant.sku, size)] === 0);
}

/**
 * Aplica as regras de lançamento: o que existe, o que se pode ver e o que se pode comprar.
 * É a única fonte usada pelas páginas, pela pesquisa, pelo assistente e pelo checkout.
 */
export async function buildStore(member: boolean, now = Date.now()): Promise<Store> {
  const docs = await allDocs();
  const settings = docs.settings[0] ?? seed.settings[0];
  const stock: Record<string, number> = {};
  if (await getDb()) for (const row of await rows("SELECT key,qty FROM stock")) stock[String(row.key)] = Number(row.qty);

  const collections = docs.collection.filter((c) => c.status !== "draft");
  const gate = new Map<string, { episode: Episode; state: EpisodeState }>();
  const hidden = new Set<string>();
  const states = new Map<string, EpisodeState>();

  for (const episode of docs.episode) {
    let state: EpisodeState = episode.status === "draft" ? "soon" : episode.status;
    // Um episódio com data abre sozinho; com acesso antecipado, abre primeiro aos membros.
    if (state === "soon" && past(episode.date, now)) state = "available";
    else if (state === "soon" && past(episode.membersAt, now)) state = "members";
    else if (state === "available" && episode.date && !past(episode.date, now)) state = past(episode.membersAt, now) ? "members" : "soon";
    states.set(episode.id, state);
    const locked = episode.status === "draft" || (episode.secret && !member) || (state === "soon" && episode.hideProducts) || (state === "members" && !member && episode.hideProducts);
    for (const id of episode.products) {
      if (locked) hidden.add(id);
      const current = gate.get(id);
      // Se o artigo está em vários episódios, conta o que já abriu.
      if (!current || current.state === "soon") gate.set(id, { episode, state });
    }
  }
  // Um artigo já aberto noutro episódio não fica escondido.
  for (const [id, { episode, state }] of gate) if (state === "available" && episode.status !== "draft" && !episode.secret) hidden.delete(id);

  const products: ProductView[] = docs.product
    .filter((p) => p.status !== "draft" && !hidden.has(p.id) && (!p.membersOnly || member))
    .map((product) => {
      const own: Record<string, number> = {};
      for (const v of product.variants) for (const size of product.sizes.length ? product.sizes : [""]) {
        const key = stockKey(v.sku, size);
        if (key in stock) own[key] = stock[key];
      }
      const g = gate.get(product.id);
      const open = !g || g.state === "available" || (g.state === "members" && member);
      const soldOut = product.variants.length > 0 && product.variants.every((v) => variantOut({ sizes: product.sizes, stock: own }, v));
      return {
        ...product, stock: own, soldOut,
        buyable: product.status === "live" && product.price !== null && open && !soldOut && product.variants.length > 0,
        episode: g && { id: g.episode.id, number: g.episode.number, date: g.episode.date },
      };
    });

  const episodes: EpisodeView[] = docs.episode
    .filter((e) => e.status !== "draft" && (!e.secret || member))
    .map((episode) => {
      const items = episode.products.flatMap((id) => products.filter((p) => p.id === id));
      let state = states.get(episode.id) ?? "soon";
      if (state === "available" && items.length && items.every((p) => p.soldOut || p.status === "archived")) state = "soldout";
      return { ...episode, state, items, concealed: items.length < episode.products.length || !episode.products.length, col: collections.find((c) => c.id === episode.collection) };
    });

  return { settings, collections, products, episodes, docs, member };
}

export const listed = (products: ProductView[]) => products.filter((p) => p.status !== "archived");

export const blackoutOn = (settings: Settings, now = Date.now()) =>
  settings.blackout && (!settings.blackoutEndsAt || Date.parse(settings.blackoutEndsAt) > now);

/** O episódio em destaque; quando um blackout acaba, passa a ser o que ele anunciava. */
export function heroEpisode(store: Store): EpisodeView | undefined {
  const { settings, episodes } = store;
  const afterBlackout = settings.blackout && !blackoutOn(settings) ? settings.blackoutEpisode : "";
  return episodes.find((e) => e.id === afterBlackout) ?? episodes.find((e) => e.id === settings.heroEpisode) ?? episodes[0];
}

export const siteUrl = cache((): string => {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  const host = process.env.RAILWAY_PUBLIC_DOMAIN || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "http://localhost:3000";
});

/** Hora do pedido, para páginas geradas no servidor. */
export const requestTime = cache(() => Date.now());
