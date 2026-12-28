import { t } from "./i18n";

/** Contorno recortado: união de `add` menos `cut`. Unidades 0–1000, y para baixo. */
export type Clip = { add: string[]; cut?: string[] };
export type Seam = { d: string; w?: number; kind?: "seam" | "stitch" | "rib" | "zip" | "patch" | "fill"; /** Só na vista plana: em 3D é uma peça à parte. */ flat?: boolean };
export type Extra = "drawstring" | "zipper" | "buttons" | "brim" | "straps" | "waistcord";
export type Category = "tops" | "hoodies" | "sweats" | "shorts" | "pants" | "shirts" | "jackets" | "dresses" | "hats" | "acc";

export type Garment = {
  id: string;
  name: [string, string];
  cat: Category;
  /** Custo de produção estimado, em USD. O utilizador pode mudá-lo por produto. */
  cost: number;
  body: string[];
  front: Clip;
  back: Clip;
  seamsFront: Seam[];
  seamsBack: Seam[];
  extras: Extra[];
  thick: number;
  folds: number;
  sizes: string[];
  /** Centro e largura da zona de estampagem principal. */
  print: { x: number; y: number; w: number; h: number };
  sleeves?: { x: number; y: number };
  /** Medidas do molde; `models/bake.py` usa-as para fazer o manequim. */
  up?: Upper;
  leg?: Legs;
};

const f = (n: number) => Math.round(n * 10) / 10;
const APPAREL = ["XS", "S", "M", "L", "XL", "2XL"];

type Legs = { waist: number; hip: number; out: number; inn: number; len: number; gather?: boolean };
type Upper = {
  w: number; hem: number; len: number; sh: number; ang: number; sl: number; cuff: number;
  neck: number; depth: number; tank?: boolean; hood?: boolean; ribbed?: boolean; vee?: boolean; flare?: boolean;
};

/** Altura da axila; igual em models/bodies.py. */
const armpit = (p: Upper) => (p.tank ? 172 + 190 : 198 + (p.sl > 300 ? 176 : 150));

/** Desenha metade da peça e espelha-a. `ext` prolonga punhos e bainha, para que fiquem abertos no 3D. */
function upperPath(p: Upper, depth: number, ext: number): string {
  const ny = 150, sy = ny + (p.tank ? 22 : 48), a = (p.ang * Math.PI) / 180, C = Math.cos(a), N = Math.sin(a);
  const ox = p.sh + p.sl * C, oy = sy + p.sl * N, ix = ox - p.cuff * N, iy = oy + p.cuff * C;
  const ux = p.sl > 300 ? 0.42 : 0.35, uy = p.sl > 300 ? 0.33 : 0.12; // curva debaixo do braço; igual em models/bodies.py
  const ay = armpit(p), mid = (ay + p.len) / 2, waist = p.flare ? p.w * 0.86 : (p.w + p.hem) / 2 - 3;
  const R = (x: number, y: number) => `${f(500 + x)} ${f(y)}`, l = (x: number, y: number) => R(-x, y);
  // o prolongamento parte sempre do contorno real: assim a frente e as costas fecham sem frestas
  const top = ext && !p.hood ? 40 : ny, s = ext * 0.5;
  let d = `M${l(p.neck, top)}`;
  if (ext || !depth) d += `L${R(p.neck, top)}L${R(p.neck, ny)}`;
  else if (p.vee) d += `L500 ${f(ny + depth)}L${R(p.neck, ny)}`;
  else d += `C${l(p.neck * 0.86, ny + depth * 0.95)} ${l(p.neck * 0.5, ny + depth)} 500 ${f(ny + depth)}C${R(p.neck * 0.5, ny + depth)} ${R(p.neck * 0.86, ny + depth * 0.95)} ${R(p.neck, ny)}`;
  if (p.tank && ext) d += `L${R(p.sh, sy)}L${R(p.sh + 110, sy + 40)}L${R(p.w + 110, ay)}L${R(p.w, ay)}`;
  else if (p.tank) d += `L${R(p.sh, sy)}C${R(p.sh - 12, sy + 90)} ${R(p.w - 45, ay - 20)} ${R(p.w, ay)}`;
  else {
    d += `Q${R(p.sh * 0.75, ny + 18)} ${R(p.sh, sy)}Q${R(p.sh + p.sl * C * 0.45, sy + p.sl * N * 0.3)} ${R(ox, oy)}`;
    if (ext) d += `L${R(ox + s * C, oy + s * N)}L${R(ix + s * C, iy + s * N)}`;
    d += `L${R(ix, iy)}Q${R(p.w + (ix - p.w) * ux, ay + (iy - ay) * uy)} ${R(p.w, ay)}`;
  }
  d += `Q${R(waist, mid)} ${R(p.hem, p.len)}`;
  d += ext ? `V${p.len + ext}L${l(p.hem, p.len + ext)}L${l(p.hem, p.len)}` : `Q500 ${f(p.len + 16)} ${l(p.hem, p.len)}`;
  d += `Q${l(waist, mid)} ${l(p.w, ay)}`;
  if (p.tank && ext) d += `L${l(p.w + 110, ay)}L${l(p.sh + 110, sy + 40)}L${l(p.sh, sy)}`;
  else if (p.tank) d += `C${l(p.w - 45, ay - 20)} ${l(p.sh - 12, sy + 90)} ${l(p.sh, sy)}`;
  else {
    d += `Q${l(p.w + (ix - p.w) * ux, ay + (iy - ay) * uy)} ${l(ix, iy)}`;
    if (ext) d += `L${l(ix + s * C, iy + s * N)}L${l(ox + s * C, oy + s * N)}`;
    d += `L${l(ox, oy)}Q${l(p.sh + p.sl * C * 0.45, sy + p.sl * N * 0.3)} ${l(p.sh, sy)}Q${l(p.sh * 0.75, ny + 18)} ${l(p.neck, ny)}`;
  }
  return `${d}L${l(p.neck, ny)}Z`;
}

const HOOD = "M352 214C338 120 372 26 500 20C628 26 662 120 648 214C610 262 390 262 352 214Z";
const HOOD_EDGE = "M500 58C566 60 590 118 577 176C563 222 528 243 500 252C472 243 437 222 423 176C410 118 434 60 500 58Z";
const HOOD_HOLE = "M500 74C556 76 574 124 562 172C550 210 522 228 500 236C478 228 450 210 438 172C426 124 444 76 500 74Z";

function upper(p: Upper, o: Partial<Garment> & Pick<Garment, "id" | "name" | "cat" | "cost">, extraSeams: Seam[] = []): Garment {
  const sy = 150 + (p.tank ? 22 : 48), ay = armpit(p);
  const a = (p.ang * Math.PI) / 180;
  const cx = p.sh + p.sl * Math.cos(a), cy = sy + p.sl * Math.sin(a);
  const ix = cx - p.cuff * Math.sin(a), iy = cy + p.cuff * Math.cos(a);
  const both = (fn: (s: 1 | -1) => string) => fn(1) + fn(-1);
  const X = (s: number, x: number) => f(500 + s * x);
  const sleeve: Seam[] = p.tank
    ? [{ d: both((s) => `M${X(s, p.sh - 9)} ${sy}C${X(s, p.sh - 22)} ${sy + 92} ${X(s, p.w - 54)} ${ay - 14} ${X(s, p.w)} ${ay + 9}`), kind: "stitch" }]
    : [{ d: both((s) => `M${X(s, p.sh)} ${sy}Q${X(s, p.sh - 26)} ${sy + 80} ${X(s, p.w)} ${ay}`) }];
  const band = (off: number) => {
    const bx = cx - off * Math.cos(a), by = cy - off * Math.sin(a), jx = ix - off * Math.cos(a), jy = iy - off * Math.sin(a);
    return both((s) => `M${X(s, bx + 14)} ${f(by)}L${X(s, jx - 8)} ${f(jy)}`);
  };
  const cuffFill = both((s) => {
    const o2 = 44, bx = cx - o2 * Math.cos(a), by = cy - o2 * Math.sin(a), jx = ix - o2 * Math.cos(a), jy = iy - o2 * Math.sin(a);
    return `M${X(s, bx + 12)} ${f(by - 6)}L${X(s, cx + 12)} ${f(cy + 4)}L${X(s, ix - 10)} ${f(iy + 4)}L${X(s, jx - 10)} ${f(jy)}Z`;
  });
  const hem: Seam[] = p.ribbed
    ? [{ d: `M200 ${p.len - 50}Q500 ${p.len - 34} 800 ${p.len - 50}V${p.len + 30}H200Z${cuffFill}`, kind: "rib" }, { d: `M200 ${p.len - 50}Q500 ${p.len - 34} 800 ${p.len - 50}${band(44)}` }]
    : [{ d: `M150 ${p.len - 18}Q500 ${p.len - 2} 850 ${p.len - 18}${p.tank ? "" : band(17)}`, kind: "stitch" }];
  const neck = (dep: number): Seam[] => {
    if (p.hood) return [];
    const e = p.vee
      ? `M${500 - p.neck} 150L500 ${150 + dep}L${500 + p.neck} 150`
      : `M${500 - p.neck} 150C${f(500 - p.neck * 0.86)} ${f(150 + dep * 0.95)} ${f(500 - p.neck * 0.5)} ${150 + dep} 500 ${150 + dep}C${f(500 + p.neck * 0.5)} ${150 + dep} ${f(500 + p.neck * 0.86)} ${f(150 + dep * 0.95)} ${500 + p.neck} 150`;
    return [{ d: e, w: 48, kind: "rib" }];
  };
  const hoodSeam: Seam[] = p.hood ? [{ d: "M352 214C390 262 610 262 648 214" }] : [];
  const base = upperPath(p, p.depth, 0);
  const filled = upperPath(p, 0, 0);
  return {
    body: [upperPath(p, 0, 130), ...(p.hood ? [HOOD] : [])],
    front: p.hood ? { add: [filled, HOOD], cut: [HOOD_HOLE] } : { add: [base] },
    back: p.hood ? { add: [filled, HOOD] } : { add: [upperPath({ ...p, vee: false }, p.tank ? 66 : 14, 0)] },
    seamsFront: [...sleeve, ...hem, ...neck(p.depth), ...hoodSeam, ...(p.hood ? [{ d: HOOD_EDGE, w: 30, kind: "stitch" as const }] : []), ...extraSeams],
    seamsBack: [...sleeve, ...hem, ...(p.vee ? [] : neck(p.tank ? 66 : 14)), ...hoodSeam, ...(p.hood ? [{ d: "M500 20V244" }] : [])],
    up: p, extras: [], thick: 100, folds: 1, sizes: APPAREL,
    print: { x: 500, y: p.hood ? 465 : 400, w: p.w * 1.35, h: Math.min(420, p.len - 370) },
    sleeves: p.tank ? undefined : { x: p.sh + p.sl * Math.cos(a) * 0.55 - p.cuff * 0.32, y: sy + p.sl * Math.sin(a) * 0.55 + p.cuff * 0.22 },
    ...o,
  };
}

function legs(q: Legs, o: Partial<Garment> & Pick<Garment, "id" | "name" | "cat" | "cost">, extra: Seam[] = []): Garment {
  const path = (e: number) => {
    const top = 100 - e, R = (x: number) => f(500 + x), L = (x: number) => f(500 - x), knee = (420 + q.len) / 2;
    const kOut = q.gather ? q.hip + 14 : (q.hip + q.out) / 2 + 6, end = e ? `V${q.len + e}` : "";
    return `M${L(q.waist)} ${top}H${R(q.waist)}V100C${R(q.waist + 12)} 200 ${R(q.hip)} 260 ${R(q.hip)} 340Q${R(kOut)} ${knee} ${R(q.out)} ${q.len}${end}H${R(q.inn)}V${q.len}Q${R(q.inn * 0.55)} ${knee} ${R(5)} 425H${L(5)}Q${L(q.inn * 0.55)} ${knee} ${L(q.inn)} ${q.len}${end}H${L(q.out)}V${q.len}Q${L(kOut)} ${knee} ${L(q.hip)} 340C${L(q.hip)} 260 ${L(q.waist + 12)} 200 ${L(q.waist)} 100Z`;
  };
  const seams = (back: boolean): Seam[] => [
    { d: "M150 100H850V152H150Z", kind: "rib" }, { d: "M150 152H850" }, { d: back ? "M500 152V425" : "M500 152Q506 320 500 425" },
    ...(q.gather ? [{ d: `M100 ${q.len - 46}H900V${q.len + 20}H100Z`, kind: "rib" as const }, { d: `M100 ${q.len - 46}H900` }] : [{ d: `M100 ${q.len - 20}H900`, kind: "stitch" as const }]),
    ...(back ? [{ d: "M560 215H640V310L600 326L560 310Z", kind: "patch" as const }] : [{ d: `M${500 - q.waist + 18} 156Q${500 - q.hip + 40} 240 ${500 - q.hip} 292M${500 + q.waist - 18} 156Q${500 + q.hip - 40} 240 ${500 + q.hip} 292`, kind: "stitch" as const }]),
  ];
  return {
    body: [path(90)], front: { add: [path(0)] }, back: { add: [path(0)] },
    seamsFront: [...seams(false), ...extra], seamsBack: seams(true), leg: q, extras: ["waistcord"], thick: 84, folds: 1, sizes: APPAREL,
    print: { x: 600, y: 330, w: 120, h: 160 }, ...o,
  };
}

const TEE: Upper = { w: 220, hem: 218, len: 850, sh: 204, ang: 52, sl: 212, cuff: 150, neck: 86, depth: 80 };
const OVER: Upper = { w: 246, hem: 242, len: 830, sh: 242, ang: 54, sl: 230, cuff: 168, neck: 88, depth: 76 };
const LONG: Upper = { w: 220, hem: 216, len: 850, sh: 204, ang: 70, sl: 520, cuff: 122, neck: 86, depth: 78 };
const SWEAT: Upper = { w: 268, hem: 252, len: 780, sh: 236, ang: 69, sl: 500, cuff: 150, neck: 88, depth: 70, ribbed: true };
const HOODIE: Upper = { ...SWEAT, w: 272, len: 800, hem: 256, neck: 120, depth: 0, hood: true };

const KANGAROO: Seam = { d: "M385 566H615L672 674V738H328V674Z", kind: "patch" };
const CHEST_POCKET: Seam = { d: "M560 330H640V420L600 436L560 420Z", kind: "patch" };
const WELT: Seam = { d: "M340 600L318 720M660 600L682 720", w: 9, kind: "seam" };
const zip = (y0: number, y1: number): Seam => ({ d: `M500 ${y0}V${y1}`, w: 15, kind: "zip" });
const COLLAR: Seam = { d: "M410 140L500 214L448 268L384 170ZM590 140L500 214L552 268L616 170Z", kind: "patch", flat: true };

const TEE_C = "tops", ONE = ["U"];

export const GARMENTS: Garment[] = [
  upper(TEE, { id: "tee", name: ["T-shirt clássica", "Classic tee"], cat: TEE_C, cost: 7 }),
  upper(OVER, { id: "tee-over", name: ["T-shirt oversized", "Oversized tee"], cat: TEE_C, cost: 9.5 }),
  upper({ ...OVER, len: 690 }, { id: "tee-boxy", name: ["T-shirt boxy curta", "Boxy crop tee"], cat: TEE_C, cost: 9 }),
  upper({ ...TEE, w: 186, hem: 192, len: 800, sh: 170, ang: 46, sl: 165, cuff: 112, vee: true, depth: 104 }, { id: "tee-v", name: ["T-shirt decote em V", "V-neck tee"], cat: TEE_C, cost: 7.5 }),
  upper({ ...TEE, len: 900 }, { id: "tee-pocket", name: ["T-shirt com bolso", "Pocket tee"], cat: TEE_C, cost: 8.5 }, [CHEST_POCKET]),
  upper({ ...TEE, w: 176, hem: 180, len: 600, sh: 160, ang: 44, sl: 132, cuff: 98 }, { id: "tee-baby", name: ["Baby tee", "Baby tee"], cat: TEE_C, cost: 7.5 }),
  upper(LONG, { id: "long", name: ["Manga comprida", "Long sleeve"], cat: TEE_C, cost: 10.5 }),
  upper({ ...OVER, ang: 70, sl: 470, cuff: 146 }, { id: "long-over", name: ["Manga comprida larga", "Oversized long sleeve"], cat: TEE_C, cost: 12 }),
  upper({ ...TEE, tank: true, sh: 146, neck: 86, depth: 128, w: 200 }, { id: "tank", name: ["Top de alças", "Tank top"], cat: TEE_C, cost: 7 }),
  upper({ ...TEE, tank: true, sh: 196, neck: 84, depth: 86, w: 222, hem: 222 }, { id: "jersey", name: ["Camisola de basquete", "Basketball jersey"], cat: TEE_C, cost: 13 }),
  upper(HOODIE, { id: "hoodie", name: ["Hoodie", "Hoodie"], cat: "hoodies", cost: 19, extras: ["drawstring"], thick: 125 }, [KANGAROO]),
  upper({ ...HOODIE, w: 300, hem: 284, sh: 266, len: 790, sl: 470 }, { id: "hoodie-over", name: ["Hoodie oversized", "Oversized hoodie"], cat: "hoodies", cost: 23, extras: ["drawstring"], thick: 132 }, [KANGAROO]),
  upper(HOODIE, { id: "hoodie-zip", name: ["Hoodie com fecho", "Zip hoodie"], cat: "hoodies", cost: 22, extras: ["drawstring", "zipper"], thick: 125, print: { x: 605, y: 380, w: 130, h: 130 } }, [KANGAROO, zip(240, 860)]),
  upper({ ...HOODIE, len: 640 }, { id: "hoodie-crop", name: ["Hoodie curto", "Cropped hoodie"], cat: "hoodies", cost: 20, extras: ["drawstring"], thick: 125 }),
  upper(SWEAT, { id: "sweat", name: ["Sweatshirt", "Sweatshirt"], cat: "sweats", cost: 17, thick: 118 }),
  upper({ ...SWEAT, neck: 92, depth: 20 }, { id: "sweat-quarter", name: ["Sweat meio-fecho", "Quarter-zip"], cat: "sweats", cost: 21, thick: 118, extras: ["zipper"], print: { x: 500, y: 480, w: 290, h: 280 } }, [zip(170, 350)]),
  upper({ ...SWEAT, w: 296, hem: 282, sh: 262, sl: 470 }, { id: "sweat-over", name: ["Sweatshirt oversized", "Oversized sweatshirt"], cat: "sweats", cost: 20, thick: 124 }),
  legs({ waist: 172, hip: 212, out: 252, inn: 24, len: 630 }, { id: "shorts", name: ["Calções", "Shorts"], cat: "shorts", cost: 14 }),
  legs({ waist: 170, hip: 214, out: 244, inn: 30, len: 780 }, { id: "shorts-long", name: ["Calções de basquete", "Basketball shorts"], cat: "shorts", cost: 15 }),
  legs({ waist: 156, hip: 184, out: 170, inn: 76, len: 940, gather: true }, { id: "joggers", name: ["Calças de treino", "Joggers"], cat: "pants", cost: 20 }),
  legs({ waist: 162, hip: 196, out: 232, inn: 40, len: 950 }, { id: "pants-wide", name: ["Calças largas", "Wide-leg pants"], cat: "pants", cost: 24 }),
  legs({ waist: 160, hip: 196, out: 212, inn: 52, len: 950 }, { id: "cargo", name: ["Calças cargo", "Cargo pants"], cat: "pants", cost: 28 }, [{ d: "M276 540H372V660H276ZM628 540H724V660H628Z", kind: "patch" }, { d: "M270 562H378M622 562H730", kind: "stitch" }]),
  upper({ ...TEE, neck: 84, depth: 62 }, { id: "polo", name: ["Polo", "Polo shirt"], cat: "shirts", cost: 14, extras: ["buttons"], print: { x: 600, y: 370, w: 100, h: 100 } }, [{ d: "M478 214H522V370H478Z", kind: "patch" }, COLLAR]),
  upper({ ...OVER, len: 800, neck: 88, depth: 96, vee: true }, { id: "camp", name: ["Camisa de manga curta", "Camp shirt"], cat: "shirts", cost: 19, extras: ["buttons"], print: { x: 610, y: 400, w: 120, h: 120 } }, [{ d: "M500 246V830", kind: "stitch", w: 22 }, { d: "M404 138L500 246L440 316L366 172ZM596 138L500 246L560 316L634 172Z", kind: "patch", flat: true }]),
  upper({ ...SWEAT, len: 770, neck: 88, depth: 30 }, { id: "bomber", name: ["Casaco bomber", "Bomber jacket"], cat: "jackets", cost: 36, extras: ["zipper"], thick: 130, print: { x: 600, y: 370, w: 120, h: 120 } }, [zip(180, 800), WELT]),
  upper({ ...SWEAT, len: 770, neck: 88, depth: 34 }, { id: "varsity", name: ["Casaco varsity", "Varsity jacket"], cat: "jackets", cost: 42, extras: ["buttons"], thick: 130, print: { x: 600, y: 370, w: 120, h: 120 } }, [{ d: "M500 184V790", w: 20, kind: "stitch" }, WELT]),
  upper({ ...TEE, w: 178, hem: 268, len: 950, sh: 166, ang: 44, sl: 142, cuff: 104, flare: true }, { id: "dress-tee", name: ["Vestido t-shirt", "T-shirt dress"], cat: "dresses", cost: 18 }),
  upper({ ...TEE, tank: true, w: 168, hem: 230, len: 940, sh: 126, neck: 76, depth: 118, flare: true }, { id: "dress-tank", name: ["Vestido de alças", "Tank dress"], cat: "dresses", cost: 17 }),
  {
    id: "cap", name: ["Boné", "Cap"], cat: "hats", cost: 11, sizes: ONE, thick: 250, folds: 0, extras: ["brim"],
    body: ["M250 640C240 470 340 334 500 330C660 334 760 470 750 640V760H250Z"],
    front: { add: ["M250 640C240 470 340 334 500 330C660 334 760 470 750 640Q500 700 250 640Z"] },
    back: { add: ["M250 640C240 470 340 334 500 330C660 334 760 470 750 640Q500 700 250 640Z"], cut: ["M420 700C420 580 460 556 500 556C540 556 580 580 580 700Z"] },
    seamsFront: [{ d: "M500 330V680", kind: "seam" }, { d: "M500 330C420 400 350 520 338 664M500 330C580 400 650 520 662 664" }], seamsBack: [{ d: "M500 330V556" }, { d: "M406 700C406 570 452 541 500 541C548 541 594 570 594 700", kind: "stitch", w: 26 }],
    print: { x: 500, y: 520, w: 200, h: 130 },
  },
  {
    id: "beanie", name: ["Gorro", "Beanie"], cat: "hats", cost: 9, sizes: ONE, thick: 210, folds: 0.4, extras: [],
    body: ["M270 560C262 340 360 226 500 222C640 226 738 340 730 560L738 730V860H262V730Z"],
    front: { add: ["M270 560C262 340 360 226 500 222C640 226 738 340 730 560L738 730Q500 768 262 730Z"] },
    back: { add: ["M270 560C262 340 360 226 500 222C640 226 738 340 730 560L738 730Q500 768 262 730Z"] },
    seamsFront: [{ d: "M200 200H800V800H200Z", kind: "rib" }, { d: "M240 566Q500 604 760 566", w: 5 }], seamsBack: [{ d: "M200 200H800V800H200Z", kind: "rib" }, { d: "M240 566Q500 604 760 566", w: 5 }],
    print: { x: 500, y: 665, w: 150, h: 90 },
  },
  {
    id: "bucket", name: ["Chapéu bucket", "Bucket hat"], cat: "hats", cost: 12, sizes: ONE, thick: 230, folds: 0.2, extras: [],
    body: ["M340 290V200H660V290L700 520L810 690V800H190V690L300 520Z"],
    front: { add: ["M340 290Q500 262 660 290L700 520L810 690Q500 770 190 690L300 520Z"] }, back: { add: ["M340 290Q500 262 660 290L700 520L810 690Q500 770 190 690L300 520Z"] },
    seamsFront: [{ d: "M296 522Q500 562 704 522" }, { d: "M262 580Q500 632 738 580M228 636Q500 700 772 636", kind: "stitch" }], seamsBack: [{ d: "M296 522Q500 562 704 522" }, { d: "M262 580Q500 632 738 580M228 636Q500 700 772 636", kind: "stitch" }],
    print: { x: 500, y: 420, w: 190, h: 130 },
  },
  {
    id: "tote", name: ["Saco de pano", "Tote bag"], cat: "acc", cost: 8, sizes: ONE, thick: 46, folds: 0.7, extras: ["straps"],
    body: ["M250 370V300H750V370L762 900Q500 916 238 900Z"], front: { add: ["M250 370H750L762 900Q500 916 238 900Z"] }, back: { add: ["M250 370H750L762 900Q500 916 238 900Z"] },
    seamsFront: [{ d: "M200 402H800", kind: "stitch" }], seamsBack: [{ d: "M200 402H800", kind: "stitch" }], print: { x: 500, y: 640, w: 360, h: 380 },
  },
  {
    id: "sock", name: ["Meias", "Socks"], cat: "acc", cost: 6, sizes: ["36–40", "41–46"], thick: 60, folds: 0.4, extras: [],
    body: ["M390 60H560V560C570 640 640 690 740 760C800 820 760 900 680 900C560 900 400 800 384 660Z"], front: { add: ["M390 120H560V560C570 640 640 690 740 760C800 820 760 900 680 900C560 900 400 800 384 660Z"] },
    back: { add: ["M610 120H440V560C430 640 360 690 260 760C200 820 240 900 320 900C440 900 600 800 616 660Z"] },
    seamsFront: [{ d: "M300 120H700V200H300Z", kind: "rib" }, { d: "M384 640Q470 640 520 600M690 726Q640 800 650 900" }], seamsBack: [{ d: "M300 120H700V200H300Z", kind: "rib" }, { d: "M616 640Q530 640 480 600M310 726Q360 800 350 900" }], print: { x: 475, y: 380, w: 120, h: 220 },
  },
  {
    id: "cushion", name: ["Almofada", "Cushion"], cat: "acc", cost: 10, sizes: ["45×45"], thick: 120, folds: 0.6, extras: [],
    body: ["M200 200Q500 236 800 200Q764 500 800 800Q500 764 200 800Q236 500 200 200Z"], front: { add: ["M200 200Q500 236 800 200Q764 500 800 800Q500 764 200 800Q236 500 200 200Z"] }, back: { add: ["M200 200Q500 236 800 200Q764 500 800 800Q500 764 200 800Q236 500 200 200Z"] },
    seamsFront: [], seamsBack: [], print: { x: 500, y: 500, w: 420, h: 420 },
  },
];

export const garmentById = (id: string): Garment => GARMENTS.find((g) => g.id === id) ?? GARMENTS[0];
export const garmentName = (id: string): string => t(...garmentById(id).name);

export const CATEGORIES: { id: Category; name: [string, string]; cover: string }[] = [
  { id: "tops", name: ["T-shirts e mangas compridas", "T-shirts & long sleeves"], cover: "tee" },
  { id: "hoodies", name: ["Hoodies", "Hoodies"], cover: "hoodie-zip" },
  { id: "sweats", name: ["Sweatshirts", "Sweatshirts"], cover: "sweat" },
  { id: "shorts", name: ["Calções", "Shorts"], cover: "shorts" },
  { id: "pants", name: ["Calças", "Pants"], cover: "joggers" },
  { id: "shirts", name: ["Camisas e polos", "Shirts & polos"], cover: "camp" },
  { id: "jackets", name: ["Casacos", "Jackets"], cover: "bomber" },
  { id: "dresses", name: ["Vestidos", "Dresses"], cover: "dress-tee" },
  { id: "hats", name: ["Chapéus e bonés", "Hats & caps"], cover: "cap" },
  { id: "acc", name: ["Acessórios", "Accessories"], cover: "tote" },
];

export const COLORS: { hex: string; name: [string, string] }[] = [
  { hex: "#f4f4f2", name: ["Branco", "White"] }, { hex: "#e6dcc8", name: ["Cru", "Ecru"] }, { hex: "#b9bcbf", name: ["Cinza", "Grey"] },
  { hex: "#4a4d52", name: ["Grafite", "Graphite"] }, { hex: "#17181a", name: ["Preto", "Black"] }, { hex: "#1d2a4d", name: ["Marinho", "Navy"] },
  { hex: "#2f5fd0", name: ["Azul", "Blue"] }, { hex: "#9cc3dc", name: ["Azul-céu", "Sky"] }, { hex: "#1f4d3a", name: ["Verde-garrafa", "Bottle green"] },
  { hex: "#8c9a5b", name: ["Oliva", "Olive"] }, { hex: "#efc53d", name: ["Amarelo", "Yellow"] }, { hex: "#e2682c", name: ["Laranja", "Orange"] },
  { hex: "#c22f34", name: ["Vermelho", "Red"] }, { hex: "#6b1f33", name: ["Bordô", "Burgundy"] }, { hex: "#e9a9ba", name: ["Rosa", "Pink"] },
  { hex: "#b9a5dc", name: ["Lilás", "Lilac"] }, { hex: "#7a553c", name: ["Castanho", "Brown"] },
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
