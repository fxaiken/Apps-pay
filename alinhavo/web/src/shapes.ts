/** Biblioteca de formas: caminhos numa caixa 0–100. Preenchidos com regra par-ímpar. */
const pt = (cx: number, cy: number, r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
const star = (n: number, out: number, inn: number, rot = -Math.PI / 2) => "M" + Array.from({ length: n * 2 }, (_, i) => pt(50, 50, i % 2 ? inn : out, rot + (i * Math.PI) / n)).join("L") + "Z";
const ring = (r: number, w: number, cx = 50, cy = 50) => circ(r, cx, cy) + circ(r - w, cx, cy);
const circ = (r: number, cx = 50, cy = 50) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const petals = (n: number, r: number, w: number) => Array.from({ length: n }, (_, i) => {
  const a = (i * 2 * Math.PI) / n;
  return `M50 50Q${pt(50, 50, r * 0.7, a - w)} ${pt(50, 50, r, a)}Q${pt(50, 50, r * 0.7, a + w)} 50 50Z`;
}).join("");
const checker = (n: number) => { let d = ""; const s = 100 / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) % 2 === 0) d += rect(x * s, y * s, s, s); return d; };
const blob = (n: number, amp: number) => "M" + Array.from({ length: 90 }, (_, i) => { const a = (i / 90) * Math.PI * 2; return pt(50, 50, 42 + amp * Math.sin(a * n), a); }).join("L") + "Z";
const globe = () => ring(48, 3) + rect(2, 48.5, 96, 3) + rect(48.5, 2, 3, 96) + [18, 34].map((r) => `M50 2C${50 - r * 1.35} 20 ${50 - r * 1.35} 80 50 98C${50 + r * 1.35} 80 ${50 + r * 1.35} 20 50 2ZM50 5C${50 + r * 1.35 - 3} 22 ${50 + r * 1.35 - 3} 78 50 95C${50 - r * 1.35 + 3} 78 ${50 - r * 1.35 + 3} 22 50 5Z`).join("") + rect(9, 25, 82, 2.4) + rect(9, 73, 82, 2.4);
const barbed = () => { let d = rect(0, 48.6, 100, 2.8); for (const x of [14, 38, 62, 86]) d += `M${x - 7} 40l2.4 -1.6l11.6 21.4l-2.4 1.6ZM${x + 7} 40l-2.4 -1.6l-11.6 21.4l2.4 1.6Z`; return d; };
const wave = (y: number, w: number) => `M0 ${y}` + [0, 25, 50, 75].map((x, i) => `Q${x + 12.5} ${y + (i % 2 ? 12 : -12)} ${x + 25} ${y}`).join("") + `V${y + w}` + [100, 75, 50, 25].map((x, i) => `Q${x - 12.5} ${y + w + (i % 2 ? -12 : 12)} ${x - 25} ${y + w}`).join("") + "Z";

export type ShapeGroup = { name: [string, string]; ids: string[] };
export const SHAPES: Record<string, string> = {
  star5: star(5, 50, 20), star4: star(4, 50, 11), star8: star(8, 50, 24), star12: star(12, 50, 34), burst: star(24, 50, 38), spark: "M50 0Q53 47 100 50Q53 53 50 100Q47 53 0 50Q47 47 50 0Z",
  sparkles: "M38 8Q41 47 78 50Q41 53 38 92Q35 53 0 50Q35 47 38 8ZM82 2Q83 17 98 19Q83 21 82 36Q81 21 66 19Q81 17 82 2ZM84 66Q85 79 98 81Q85 83 84 96Q83 83 70 81Q83 79 84 66Z",
  asterisk: [0, 60, 120].map((d) => { const a = (d * Math.PI) / 180, n = a + Math.PI / 2; const c = (r: number, s: number) => `${(50 + r * Math.cos(a) + s * Math.cos(n)).toFixed(1)} ${(50 + r * Math.sin(a) + s * Math.sin(n)).toFixed(1)}`; return `M${c(-48, -8)}L${c(48, -8)}L${c(48, 8)}L${c(-48, 8)}Z`; }).join(""),
  heart: "M50 92C10 62 2 42 4 28C7 6 38 2 50 26C62 2 93 6 96 28C98 42 90 62 50 92Z", heartline: "M50 92C10 62 2 42 4 28C7 6 38 2 50 26C62 2 93 6 96 28C98 42 90 62 50 92ZM50 78C82 54 88 42 86 30C82 16 60 16 50 44C40 16 18 16 14 30C12 42 18 54 50 78Z",
  bolt: "M60 0L14 56H44L34 100L86 38H54Z", flame: "M52 0C60 22 86 34 84 64C83 86 68 100 50 100C31 100 16 86 16 66C16 50 26 42 30 28C36 34 38 40 38 48C48 38 54 22 52 0ZM50 92C62 92 68 82 66 72C64 62 54 58 53 46C44 56 34 62 34 76C34 86 41 92 50 92Z",
  flower: petals(8, 50, 0.38), daisy: petals(12, 50, 0.24) + circ(9), clover: circ(22, 50, 26) + circ(22, 26, 56) + circ(22, 74, 56) + "M47 60H53Q53 86 64 98H36Q47 86 47 60Z",
  smiley: ring(48, 6) + circ(6, 34, 38) + circ(6, 66, 38) + "M22 56H29Q32 78 50 78Q68 78 71 56H78Q74 86 50 86Q26 86 22 56Z", eye: "M0 50Q50 2 100 50Q50 98 0 50ZM10 50Q50 88 90 50Q50 12 10 50Z" + ring(22, 8) + circ(7),
  skull: "M50 4C22 4 8 22 8 44C8 58 14 66 24 72V92H36V80H42V92H58V80H64V92H76V72C86 66 92 58 92 44C92 22 78 4 50 4Z" + circ(11, 32, 46) + circ(11, 68, 46) + "M50 56L43 68H57Z",
  crown: "M4 24L28 48L50 10L72 48L96 24L86 80H14ZM14 86H86V94H14Z", butterfly: "M48 34C40 8 8 2 4 22C2 42 22 54 42 52C22 56 14 70 22 84C32 96 46 82 48 62V92H52V62C54 82 68 96 78 84C86 70 78 56 58 52C78 54 98 42 96 22C92 2 60 8 52 34L50 26Z",
  cross: "M42 0H58V32H86V48H58V100H42V48H14V32H42Z", gothcross: "M50 0L60 14L56 38L80 34L92 44L80 54L56 50L60 86L50 100L40 86L44 50L20 54L8 44L20 34L44 38L40 14Z", plus: rect(38, 0, 24, 100) + rect(0, 38, 38, 24) + rect(62, 38, 38, 24),
  circle: circ(50), ring: ring(50, 9), target: ring(50, 6) + ring(36, 7) + ring(21, 7) + circ(7), square: rect(0, 0, 100, 100), frame: rect(0, 0, 100, 100) + rect(6, 6, 88, 88), triangle: "M50 6L100 94H0Z", hexagon: "M" + Array.from({ length: 6 }, (_, i) => pt(50, 50, 50, (i * Math.PI) / 3)).join("L") + "Z",
  pill: "M20 30H80A20 20 0 0 1 80 70H20A20 20 0 0 1 20 30Z", bar: rect(0, 44, 100, 12), stripes: [0, 1, 2, 3, 4].map((i) => rect(0, i * 21, 100, 11)).join(""), checker: checker(6), checkbar: checker(8), waves: wave(20, 9) + wave(46, 9) + wave(72, 9),
  shield: "M50 0L94 14V48C94 74 74 92 50 100C26 92 6 74 6 48V14ZM50 9L14 20V48C14 68 30 84 50 91C70 84 86 68 86 48V20Z", ribbon: "M0 34H16V26H84V34H100L90 50L100 66H84V74H16V66H0L10 50Z", seal: star(20, 50, 44) + ring(38, 3), badge: blob(10, 4) + ring(36, 2.5),
  blob: blob(5, 7), blob3: blob(3, 9), wavy: blob(16, 3), globe: globe(), barbed: barbed(), arrow: "M0 38H60V14L100 50L60 86V62H0Z", arrowcurve: "M6 92C6 44 30 26 62 26V6L98 38L62 70V50C40 50 22 60 6 92Z",
  drip: "M4 0H96V54Q92 64 88 54V40Q82 32 78 42V84Q71 98 64 84V48Q58 40 54 50V66Q48 78 42 66V42Q36 34 32 44V92Q25 104 18 92V46Q13 38 10 48V58Q7 64 4 58Z",
  moon: "M64 4C34 8 14 30 14 54C14 80 34 98 58 98C74 98 86 90 92 78C58 86 36 44 64 4Z", sun: star(16, 50, 33) + ring(28, 4), mountain: "M0 86L34 24L52 56L66 36L100 86ZM34 24L24 43L34 50L43 40Z", chain: [0, 1, 2].map((i) => `M${4 + i * 29} 50a14 14 0 0 1 14 -14h8a14 14 0 0 1 0 28h-8a14 14 0 0 1 -14 -14ZM${10 + i * 29} 50a8 8 0 0 0 8 8h8a8 8 0 0 0 0 -16h-8a8 8 0 0 0 -8 8Z`).join(""),
  scribble: "M4 60C20 10 34 12 32 44C30 74 44 78 50 44C56 14 70 18 66 50C64 74 78 74 96 34L99 37C82 82 58 84 61 50C64 26 58 22 54 46C46 88 24 82 27 46C29 20 22 22 8 62Z", tape: "M2 34L98 26L100 62L4 70Z", barcode: [0, 5, 9, 16, 20, 27, 31, 34, 42, 46, 53, 60, 63, 70, 77, 80, 88, 94].map((x, i) => rect(x, 10, [3, 1.6, 4, 2][i % 4], 80)).join(""),
};
export const SHAPE_GROUPS: ShapeGroup[] = [
  { name: ["Estrelas e brilhos", "Stars & sparks"], ids: ["spark", "star4", "star5", "sparkles", "star8", "star12", "burst", "asterisk", "sun", "moon"] },
  { name: ["Ícones de rua", "Street icons"], ids: ["flame", "bolt", "skull", "eye", "smiley", "heart", "heartline", "crown", "butterfly", "gothcross", "cross", "barbed", "chain", "drip", "scribble"] },
  { name: ["Emblemas", "Badges"], ids: ["shield", "seal", "badge", "ribbon", "globe", "target", "mountain", "barcode", "tape", "pill"] },
  { name: ["Geométricas", "Geometric"], ids: ["circle", "ring", "square", "frame", "triangle", "hexagon", "plus", "bar", "stripes", "checker", "checkbar", "waves", "arrow", "arrowcurve"] },
  { name: ["Orgânicas", "Organic"], ids: ["flower", "daisy", "clover", "blob", "blob3", "wavy"] },
];
