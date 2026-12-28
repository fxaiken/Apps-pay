import type { Design, Layer, ShapeLayer, TextLayer } from "./types";
import { uid } from "./store";

type L = (Partial<TextLayer> & { type: "text"; text: string }) | (Partial<ShapeLayer> & { type: "shape"; shape: string });
export type Template = { id: string; name: string; tag: [string, string]; garment: string; color: string; layers: L[] };

const T = (text: string, font: string, x: number, y: number, scale: number, color: string, o: Partial<TextLayer> = {}): L => ({ type: "text", text, font, x, y, scale, color, ...o });
const S = (shape: string, x: number, y: number, scale: number, color: string, o: Partial<ShapeLayer> = {}): L => ({ type: "shape", shape, x, y, scale, color, ...o });

export const TEMPLATES: Template[] = [
  { id: "maresia", name: "Maresia", tag: ["Praia", "Beach"], garment: "tee-over", color: "#e6dcc8", layers: [S("sun", 500, 335, 0.72, "#e2682c"), S("waves", 500, 440, 1.1, "#1d2a4d"), T("MARESIA", "Dela Gothic One", 500, 535, 0.92, "#1d2a4d"), T("clube de surf · indico", "Space Mono", 500, 582, 0.32, "#1d2a4d")] },
  { id: "trovao", name: "Trovoada", tag: ["Rock", "Rock"], garment: "tee", color: "#17181a", layers: [T("TROVOADA", "Metal Mania", 500, 320, 0.98, "#d6ff3f"), S("skull", 500, 430, 0.85, "#f4f4f2", { effect: "halftone", amount: 20 }), S("bolt", 382, 440, 0.55, "#d6ff3f", { rot: 12 }), S("bolt", 618, 440, 0.55, "#d6ff3f", { rot: -12, flip: true }), T("ao vivo no quintal 2027", "Bebas Neue", 500, 540, 0.5, "#f4f4f2")] },
  { id: "varsity", name: "Turma 09", tag: ["Universitário", "College"], garment: "sweat", color: "#1f4d3a", layers: [T("MAPUTO", "Graduate", 500, 345, 0.95, "#f4ead2", { curve: 28, effect: "outline", accent: "#c22f34", amount: 25 }), T("09", "Graduate", 500, 440, 1.5, "#f4ead2", { effect: "embroidery" })] },
  { id: "chama", name: "Chama", tag: ["Bordado", "Embroidery"], garment: "hoodie", color: "#17181a", layers: [S("flame", 500, 425, 0.6, "#e2682c", { effect: "embroidery", amount: 40 }), T("FOGO LENTO", "Anton", 500, 515, 0.75, "#f4f4f2", { effect: "embroidery", amount: 40 }), T("FOGO\nLENTO", "Anton", 500, 440, 1.7, "#e2682c", { side: "back", effect: "distressed", amount: 40, line: 1 })] },
  { id: "gotico", name: "Capela", tag: ["Gótico", "Gothic"], garment: "long", color: "#17181a", layers: [T("Capela", "UnifrakturCook", 500, 340, 1.35, "#f4f4f2"), S("gothcross", 500, 460, 0.8, "#b9bcbf", { effect: "foil", accent: "#9aa3b2", amount: 70 })] },
  { id: "glitch", name: "Sinal", tag: ["Digital", "Digital"], garment: "tee-boxy", color: "#4a4d52", layers: [T("SEM\nSINAL", "Rubik Glitch", 500, 390, 1.35, "#f4f4f2", { effect: "glitch", amount: 45, line: 1 }), S("barcode", 500, 505, 0.6, "#f4f4f2")] },
  { id: "flor", name: "Capulana", tag: ["Botânico", "Botanical"], garment: "tee", color: "#c22f34", layers: [S("daisy", 500, 390, 1.35, "#efc53d"), S("flower", 500, 390, 0.75, "#f4f4f2"), S("daisy", 390, 505, 0.5, "#f4f4f2"), S("daisy", 610, 505, 0.5, "#f4f4f2"), T("capulana", "Pacifico", 500, 575, 0.95, "#f4f4f2")] },
  { id: "corrida", name: "Box 27", tag: ["Corridas", "Racing"], garment: "tee-over", color: "#f4f4f2", layers: [S("checkbar", 330, 345, 0.42, "#17181a"), S("checkbar", 670, 345, 0.42, "#17181a"), T("BOX 27", "Black Ops One", 500, 345, 1.05, "#c22f34"), T("ENDURANCE TEAM", "Syncopate", 500, 405, 0.42, "#17181a", { spacing: 8 }), S("checker", 500, 460, 1.9, "#17181a", { side: "back" }), T("27", "Black Ops One", 500, 460, 3, "#c22f34", { side: "back", effect: "outline", accent: "#f4f4f2", amount: 80 })] },
  { id: "fofo", name: "Nuvem", tag: ["Puff", "Puff"], garment: "hoodie-over", color: "#9cc3dc", layers: [T("nuvem", "Righteous", 500, 420, 1.55, "#f4f4f2", { effect: "puff", amount: 60 }), S("sparkles", 640, 345, 0.45, "#f4f4f2", { effect: "puff" })] },
  { id: "arcade", name: "Ficha", tag: ["Retro", "Retro"], garment: "tee", color: "#1d2a4d", layers: [T("INSERT\nCOIN", "Press Start 2P", 500, 360, 0.75, "#efc53d", { effect: "shadow", accent: "#c22f34", amount: 35, line: 1.4 }), S("smiley", 500, 490, 0.7, "#efc53d")] },
  { id: "botanica", name: "Atelier", tag: ["Minimal", "Minimal"], garment: "tote", color: "#e6dcc8", layers: [T("Atelier", "Playfair Display", 500, 600, 1.25, "#17181a"), S("bar", 500, 665, 0.8, "#17181a"), T("feito a mao, sem pressa", "Space Mono", 500, 705, 0.36, "#17181a")] },
  { id: "neon", name: "Madrugada", tag: ["Neon", "Neon"], garment: "tee-over", color: "#17181a", layers: [T("madrugada", "Monoton", 500, 380, 0.82, "#ff7ab8", { effect: "glow", accent: "#ff2a8a", amount: 45 }), S("moon", 500, 480, 0.55, "#fff3c9", { effect: "glow", accent: "#ffb84d", amount: 40 })] },
  { id: "marca", name: "Selo", tag: ["Logótipo", "Logo"], garment: "cap", color: "#1d2a4d", layers: [S("seal", 500, 545, 0.66, "#f4ead2", { effect: "embroidery" }), T("AL", "Abril Fatface", 500, 547, 0.62, "#f4ead2", { effect: "embroidery" })] },
  { id: "gorro", name: "Farol", tag: ["Logótipo", "Logo"], garment: "beanie", color: "#e2682c", layers: [S("square", 500, 662, 0.46, "#17181a"), T("FAROL", "Archivo Variable", 500, 663, 0.36, "#f4f4f2", { effect: "embroidery" })] },
  { id: "treino", name: "Pista", tag: ["Desporto", "Sport"], garment: "joggers", color: "#17181a", layers: [T("PISTA", "Archivo Variable", 612, 470, 0.95, "#d6ff3f", { rot: 90 }), S("spark", 385, 250, 0.3, "#d6ff3f")] },
  { id: "marcador", name: "Bilhete", tag: ["À mão", "Hand-drawn"], garment: "sweat-over", color: "#e9a9ba", layers: [T("liga\nquando\nchegares", "Permanent Marker", 500, 425, 0.98, "#6b1f33", { line: 1, rot: -4 }), S("heartline", 640, 530, 0.4, "#6b1f33", { rot: 10 })] },
];

const DEF = { side: "front" as const, rot: 0, opacity: 1, blend: "source-over" as const, flip: false, hidden: false, locked: false, effect: "none" as const, amount: 50, accent: "#e8431f" };
export const fromTemplate = (p: Template): Design => ({
  garment: p.garment, color: p.color, fabric: "cotton",
  layers: p.layers.map((l) => (l.type === "text" ? { ...DEF, spacing: 0, line: 1.1, curve: 0, align: "center", outlineOnly: false, ...l, id: uid() } : { ...DEF, ...l, id: uid() }) as Layer),
});
