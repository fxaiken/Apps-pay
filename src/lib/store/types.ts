export type Lang = "pt" | "en";

/** Texto nas duas línguas. Se faltar uma, mostra-se a outra. */
export interface Bi {
  pt: string;
  en: string;
}

export type View = "front" | "back" | "detail" | "lifestyle";

export interface Shot {
  src: string;
  view: View;
  alt: Bi;
}

/** Uma cor de um produto. O `sku` é o identificador usado nos links e nas encomendas. */
export interface Variant {
  sku: string;
  name: Bi;
  hex: string;
  soldOut: boolean;
  images: Shot[];
  video: string;
}

export interface SizeRow {
  size: string;
  chest: number | null;
  length: number | null;
  shoulder: number | null;
  sleeve: number | null;
}

export type ProductType = "tshirt" | "cap" | "top" | "hoodie" | "trousers" | "accessory";

export interface Product {
  id: string;
  name: string;
  type: ProductType;
  collection: string;
  /** live = à venda; soon = visível mas sem compra; draft = escondido; archived = só no arquivo. */
  status: "live" | "soon" | "draft" | "archived";
  /** Meticais inteiros. null = preço por anunciar. */
  price: number | null;
  compareAt: number | null;
  description: Bi;
  variants: Variant[];
  sizes: string[];
  sizeChart: SizeRow[];
  fabric: Bi;
  fit: Bi;
  care: Bi;
  pairs: string[];
  releasedAt: string;
  membersOnly: boolean;
}

export type Art = "afterhours" | "bunny" | "champion" | "girls" | "girlsbunny" | "paradise" | "special" | "archive";

export interface Collection {
  id: string;
  name: string;
  season: string;
  tagline: Bi;
  story: Bi;
  art: Art;
  bg: string;
  fg: string;
  accent: string;
  accent2: string;
  cover: string;
  video: string;
  gallery: Shot[];
  status: "live" | "soon" | "archived" | "draft";
}

export interface Episode {
  id: string;
  collection: string;
  kind: "episode" | "special";
  number: string;
  title: Bi;
  description: Bi;
  /** ISO. Vazio = data por anunciar. */
  date: string;
  /** Início do acesso antecipado para membros. */
  membersAt: string;
  status: "soon" | "available" | "soldout" | "draft";
  products: string[];
  hideProducts: boolean;
  /** Só aparece a membros com sessão iniciada. */
  secret: boolean;
  cover: string;
  trailer: string;
}

export type ArticleKind =
  | "campaign" | "playlist" | "backstage" | "collab" | "event" | "film" | "editorial" | "interview" | "story" | "news" | "exclusive";

export interface Article {
  id: string;
  kind: ArticleKind;
  title: Bi;
  intro: Bi;
  body: Bi;
  date: string;
  cover: string;
  images: Shot[];
  embed: string;
  collection: string;
  membersOnly: boolean;
  status: "live" | "draft";
}

export interface Landing {
  id: string;
  title: Bi;
  body: Bi;
  cover: string;
  products: string[];
  episode: string;
  startsAt: string;
  endsAt: string;
  status: "live" | "draft";
}

export interface Banner {
  id: string;
  text: Bi;
  href: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface Promo {
  id: string;
  type: "percent" | "fixed" | "shipping";
  value: number;
  minimum: number;
  startsAt: string;
  endsAt: string;
  maxUses: number | null;
  active: boolean;
}

export interface Zone {
  id: string;
  /** Código ISO do país. */
  country: string;
  region: string;
  fee: number;
  eta: Bi;
  taxNote: Bi;
  active: boolean;
}

export interface Benefit {
  id: string;
  title: Bi;
  text: Bi;
  active: boolean;
}

export interface Settings {
  id: string;
  heroEpisode: string;
  nextEpisode: string;
  intro: boolean;
  languages: Lang[];
  currencies: Currency[];
  supportEmail: string;
  whatsapp: string;
  instagram: string;
  tiktok: string;
  spotify: string;
  youtube: string;
  blackout: boolean;
  blackoutEndsAt: string;
  blackoutText: Bi;
  blackoutEpisode: string;
}

export type Currency = "MZN" | "EUR" | "USD";

export interface Kinds {
  product: Product;
  collection: Collection;
  episode: Episode;
  article: Article;
  landing: Landing;
  banner: Banner;
  promo: Promo;
  zone: Zone;
  benefit: Benefit;
  settings: Settings;
}

export type Kind = keyof Kinds;

export interface CartLine {
  sku: string;
  size: string;
  qty: number;
}

export interface Address {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  address2: string;
  city: string;
  country: string;
  province: string;
  postalCode: string;
}
