import { t } from "./i18n";

export type Category = "tops" | "hoodies" | "sweats" | "shorts" | "pants" | "shirts" | "jackets" | "dresses" | "hats" | "acc";

/** Zona de estampagem: centro e tamanho, em unidades 0–1000 (y para baixo). A forma da peça vem de `public/models`. */
type Zone = { print: { x: number; y: number; w: number; h: number }; sleeves?: { x: number; y: number }; sizes?: string[]; /** Cor com que a peça começa. */ color?: string };
export type Garment = Zone & {
  id: string;
  name: [string, string];
  cat: Category;
  /** Custo de produção estimado, em USD. O utilizador pode mudá-lo por produto. */
  cost: number;
  sizes: string[];
};

const APPAREL = ["XS", "S", "M", "L", "XL", "2XL"], ONE = ["U"], DENIM = "#4f6d98";
const zone = (x: number, y: number, w: number, h: number, o: Omit<Zone, "print"> = {}): Zone => ({ print: { x, y, w, h }, ...o });
const SHORT = { x: 275, y: 370 }, LONG = { x: 275, y: 480 };

const TEE = zone(500, 420, 300, 420, { sleeves: SHORT }), TANK = zone(500, 460, 260, 360), LONGS = zone(500, 420, 300, 380, { sleeves: LONG });
const HOOD = zone(500, 430, 330, 230, { sleeves: LONG }), CHEST = zone(590, 380, 120, 120, { sleeves: SHORT }), OPEN = zone(590, 400, 120, 120, { sleeves: LONG });
const LEG = zone(590, 330, 110, 160), SHORTS = zone(640, 560, 150, 170), SKIRT = zone(600, 600, 160, 200), DRESS = zone(500, 300, 150, 160);
const CAP = zone(500, 420, 200, 130, { sizes: ONE }), BEANIE = zone(500, 740, 180, 100, { sizes: ONE }), BUCKET = zone(500, 420, 200, 110, { sizes: ONE });
const BAG = zone(500, 620, 330, 340, { sizes: ONE }), SOCK = zone(380, 330, 110, 200, { sizes: ["36–40", "41–46"] }), CUSHION = zone(500, 500, 420, 300, { sizes: ["70×45"] });

const make = (id: string, pt: string, en: string, cat: Category, cost: number, z: Zone): Garment => ({ id, name: [pt, en], cat, cost, sizes: APPAREL, ...z });

export const GARMENTS: Garment[] = [
  make("tee", "T-shirt clássica", "Classic tee", "tops", 7, TEE),
  make("tee-over", "T-shirt oversized", "Oversized tee", "tops", 9.5, TEE),
  make("tee-boxy", "T-shirt boxy curta", "Boxy crop tee", "tops", 9, TEE),
  make("tee-v", "T-shirt decote em V", "V-neck tee", "tops", 7.5, TEE),
  make("tee-baby", "Baby tee", "Baby tee", "tops", 7.5, TEE),
  make("long", "Manga comprida", "Long sleeve", "tops", 10.5, LONGS),
  make("tank", "Top de alças", "Tank top", "tops", 7, TANK),
  make("jersey", "Camisola de basquete", "Basketball jersey", "tops", 13, TANK),
  make("football", "Camisola de futebol", "Football shirt", "tops", 13, TEE),
  make("baseball", "Camisola de basebol", "Baseball jersey", "tops", 15, CHEST),
  make("hoodie", "Hoodie", "Hoodie", "hoodies", 19, HOOD),
  make("hoodie-over", "Hoodie pesado", "Heavyweight hoodie", "hoodies", 23, HOOD),
  make("hoodie-zip", "Hoodie com fecho", "Zip hoodie", "hoodies", 22, OPEN),
  make("sweat", "Sweatshirt", "Sweatshirt", "sweats", 17, LONGS),
  make("sweat-over", "Sweatshirt oversized", "Oversized sweatshirt", "sweats", 20, LONGS),
  make("turtleneck", "Camisola de gola alta", "Turtleneck", "sweats", 21, LONGS),
  make("shorts", "Calções", "Shorts", "shorts", 14, SHORTS),
  make("shorts-denim", "Calções de ganga", "Denim shorts", "shorts", 18, { ...SHORTS, color: DENIM }),
  make("joggers", "Calças de treino", "Joggers", "pants", 20, LEG),
  make("pants-wide", "Calças largas", "Wide-leg pants", "pants", 24, { ...LEG, color: DENIM }),
  make("jeans", "Calças de ganga", "Jeans", "pants", 26, { ...LEG, color: DENIM }),
  make("cargo", "Calças cargo", "Cargo pants", "pants", 28, LEG),
  make("leggings", "Leggings", "Leggings", "pants", 15, LEG),
  make("polo", "Polo", "Polo shirt", "shirts", 14, CHEST),
  make("camp", "Camisa de manga curta", "Short-sleeve shirt", "shirts", 19, CHEST),
  make("shirt", "Camisa", "Dress shirt", "shirts", 22, OPEN),
  make("bomber", "Casaco bomber", "Bomber jacket", "jackets", 36, OPEN),
  make("jacket", "Casaco com fecho", "Zip jacket", "jackets", 32, OPEN),
  make("varsity", "Casaco varsity", "Varsity jacket", "jackets", 42, OPEN),
  make("windbreaker", "Corta-vento", "Windbreaker", "jackets", 30, OPEN),
  make("puffer", "Casaco acolchoado", "Puffer jacket", "jackets", 45, OPEN),
  make("dress", "Vestido de verão", "Summer dress", "dresses", 19, TANK),
  make("dress-tank", "Vestido justo", "Fitted dress", "dresses", 18, DRESS),
  make("skirt-pleated", "Saia de pregas", "Pleated skirt", "dresses", 17, SKIRT),
  make("skirt-long", "Saia comprida", "Maxi skirt", "dresses", 19, SKIRT),
  make("skirt-denim", "Saia de ganga", "Denim skirt", "dresses", 18, { ...SKIRT, color: DENIM }),
  make("cap", "Boné", "Cap", "hats", 11, CAP),
  make("trucker", "Boné trucker", "Trucker cap", "hats", 11, CAP),
  make("beanie", "Gorro", "Beanie", "hats", 9, BEANIE),
  make("bucket", "Chapéu bucket", "Bucket hat", "hats", 12, BUCKET),
  make("tote", "Saco de pano", "Tote bag", "acc", 8, BAG),
  make("gymbag", "Saco de cordões", "Drawstring bag", "acc", 10, BAG),
  make("apron", "Avental", "Apron", "acc", 11, BAG),
  make("sock", "Meias", "Socks", "acc", 6, SOCK),
  make("cushion", "Almofada", "Cushion", "acc", 10, CUSHION),
];

/** Peças da versão 1.0 e 1.1 que deixaram de existir: os designs guardados abrem na mais parecida. */
const OLD: Record<string, string> = { "tee-pocket": "tee", "long-over": "long", "hoodie-crop": "hoodie", "sweat-quarter": "sweat", "shorts-long": "shorts", "dress-tee": "dress" };
/** Peça lisa, na sua cor de origem. */
export const blank = (g: Garment) => ({ garment: g.id, color: g.color ?? "#f4f4f2", fabric: g.color ? "denim" : "cotton", layers: [] });
export const garmentById = (id: string): Garment => GARMENTS.find((g) => g.id === (OLD[id] ?? id)) ?? GARMENTS[0];
export const garmentName = (id: string): string => t(...garmentById(id).name);

export const CATEGORIES: { id: Category; name: [string, string]; cover: string }[] = [
  { id: "tops", name: ["T-shirts e mangas compridas", "T-shirts & long sleeves"], cover: "tee" },
  { id: "hoodies", name: ["Hoodies", "Hoodies"], cover: "hoodie-zip" },
  { id: "sweats", name: ["Sweatshirts", "Sweatshirts"], cover: "sweat" },
  { id: "shorts", name: ["Calções", "Shorts"], cover: "shorts" },
  { id: "pants", name: ["Calças", "Pants"], cover: "joggers" },
  { id: "shirts", name: ["Camisas e polos", "Shirts & polos"], cover: "polo" },
  { id: "jackets", name: ["Casacos", "Jackets"], cover: "varsity" },
  { id: "dresses", name: ["Vestidos e saias", "Dresses & skirts"], cover: "dress" },
  { id: "hats", name: ["Chapéus e bonés", "Hats & caps"], cover: "cap" },
  { id: "acc", name: ["Acessórios", "Accessories"], cover: "tote" },
];

export const COLORS: { hex: string; name: [string, string] }[] = [
  { hex: "#f4f4f2", name: ["Branco", "White"] }, { hex: "#e6dcc8", name: ["Cru", "Ecru"] }, { hex: "#b9bcbf", name: ["Cinza", "Grey"] },
  { hex: "#4a4d52", name: ["Grafite", "Graphite"] }, { hex: "#17181a", name: ["Preto", "Black"] }, { hex: "#1d2a4d", name: ["Marinho", "Navy"] },
  { hex: "#2f5fd0", name: ["Azul", "Blue"] }, { hex: "#9cc3dc", name: ["Azul-céu", "Sky"] }, { hex: "#1f4d3a", name: ["Verde-garrafa", "Bottle green"] },
  { hex: "#8c9a5b", name: ["Oliva", "Olive"] }, { hex: "#efc53d", name: ["Amarelo", "Yellow"] }, { hex: "#e2682c", name: ["Laranja", "Orange"] },
  { hex: "#c22f34", name: ["Vermelho", "Red"] }, { hex: "#6b1f33", name: ["Bordô", "Burgundy"] }, { hex: "#e9a9ba", name: ["Rosa", "Pink"] },
  { hex: "#b9a5dc", name: ["Lilás", "Lilac"] }, { hex: "#4f6d98", name: ["Azul-ganga", "Denim blue"] }, { hex: "#7a553c", name: ["Castanho", "Brown"] },
];

export type Fabric = { id: string; name: [string, string]; weave: number; bump: number; rough: number; add: number; eco?: boolean };
export const FABRICS: Fabric[] = [
  { id: "cotton", name: ["Algodão", "Cotton"], weave: 1, bump: 0.5, rough: 0.92, add: 0 },
  { id: "organic", name: ["Algodão orgânico", "Organic cotton"], weave: 1, bump: 0.6, rough: 0.95, add: 2, eco: true },
  { id: "recycled", name: ["Fibras recicladas", "Recycled fibres"], weave: 1.4, bump: 0.8, rough: 0.9, add: 1.5, eco: true },
  { id: "terry", name: ["Felpa pesada", "Heavy terry"], weave: 2.4, bump: 1.2, rough: 1, add: 4 },
  { id: "denim", name: ["Ganga", "Denim"], weave: 3, bump: 1.6, rough: 0.88, add: 6 },
  { id: "nylon", name: ["Nylon", "Nylon"], weave: 0.6, bump: 0.15, rough: 0.42, add: 5 },
];
export const fabricById = (id: string): Fabric => FABRICS.find((x) => x.id === id) ?? FABRICS[0];
