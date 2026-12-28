import type { Side } from "./geometry";

export type Effect = "none" | "embroidery" | "puff" | "distressed" | "halftone" | "outline" | "shadow" | "glow" | "foil" | "mono" | "glitch";
export type Blend = "source-over" | "multiply" | "screen" | "overlay";

type LayerBase = {
  id: string; side: Side; x: number; y: number; scale: number; rot: number; opacity: number; blend: Blend;
  flip: boolean; hidden: boolean; locked: boolean; effect: Effect; amount: number; color: string; accent: string;
};
export type TextLayer = LayerBase & { type: "text"; text: string; font: string; spacing: number; line: number; curve: number; align: CanvasTextAlign; outlineOnly: boolean };
export type ShapeLayer = LayerBase & { type: "shape"; shape: string };
export type ImageLayer = LayerBase & { type: "image"; asset: string; ratio: number };
export type Layer = TextLayer | ShapeLayer | ImageLayer;

export type Design = { garment: string; color: string; fabric: string; layers: Layer[] };
export type Project = Design & { id: string; name: string; created: number; updated: number; thumb: string };

export type Board = { id: string; name: string; bg: string; updated: number; items: { id: string; asset: string; ratio: number; x: number; y: number; w: number; rot: number }[] };
export type Media = { id: string; asset: string; kind: "image" | "video"; created: number; title: string; project?: string };
export type Favourite = { id: string; layer: Layer; thumb: string };

export type Brand = { id: string; name: string; tagline: string; about: string; logo: string; live: boolean; phone: string; accent: string };
export type Product = {
  id: string; brand: string; project: string; name: string; about: string; price: number; cost: number; sizes: string[];
  images: string[]; live: boolean; created: number;
};
export type OrderStatus = "new" | "processing" | "production" | "shipping" | "delivered" | "cancelled";
export type Address = { name: string; phone: string; street: string; city: string; country: string };
export type Order = {
  id: string; ref: string; kind: "sale" | "sample"; brand: string; product: string; project: string; title: string; size: string; qty: number;
  price: number; cost: number; status: OrderStatus; created: number; image: string; address: Address; note: string; tracking: string;
};
export type Settings = {
  onboarded: boolean; lang: "" | "pt" | "en"; currency: string; brand: string; printer: string; geminiKey: string; imageModel: string; videoModel: string; address: Address;
};
