import type { Art, Collection } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { Img } from "./bits";

/** Número "aleatório" sempre igual para a mesma posição: o desenho não muda entre servidor e navegador. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Os vídeos de `/brand/` são títulos animados: as letras fazem parte da imagem e nunca se cortam. */
export const isTitleFilm = (src: string | undefined): src is string => Boolean(src?.startsWith("/brand/"));

/**
 * Uma coleção com título em vídeo só mostra o seu visual nas páginas dela.
 * No resto do site aparece com as cores do cartaz, como as outras.
 */
export function plain<T extends Partial<Pick<Collection, "video" | "bg" | "fg" | "accent" | "accent2">>>(collection: T): T;
export function plain<T extends Partial<Pick<Collection, "video" | "bg" | "fg" | "accent" | "accent2">>>(collection: T | undefined): T | undefined;
export function plain<T extends Partial<Pick<Collection, "video" | "bg" | "fg" | "accent" | "accent2">>>(collection: T | undefined): T | undefined {
  return collection && isTitleFilm(collection.video) ? { ...collection, video: "", bg: "#070608", fg: "#f4efe4", accent: "#e0182d", accent2: "#f2c230" } : collection;
}

/** Nas páginas dela, AFTER HOURS tem letra própria, em brasa; tudo o resto usa a do logótipo. */
export const titleFont = (collection: Pick<Collection, "video"> | undefined, size: "xl" | "lg" | "md") => (isTitleFilm(collection?.video) ? `ember ember-${size}` : `bone bone-${size}`);

function AfterHours({ a, b, ember }: { a: string; b: string; ember: boolean }) {
  const blocks = [{ x: 0, w: 250, top: 330 }, { x: 250, w: 190, top: 120 }, { x: 440, w: 230, top: 430 }, { x: 670, w: 130, top: 220 }];
  const lit = ember ? [b, "#ffd45e", "#ffd45e", a, "#d8248f"] : [b, b, "#f4efe4", a, "#6b2fb3"];
  return (
    <>
      {ember && <defs><radialGradient id="ah-glow" cx="50%" cy="38%" r="62%"><stop offset="0" stopColor="#e8352f" /><stop offset="0.45" stopColor="#8a1035" /><stop offset="1" stopColor="#26073a" /></radialGradient></defs>}
      <rect width="800" height="1000" fill={ember ? "url(#ah-glow)" : "#070608"} />
      {blocks.map((block, i) => (
        <g key={block.x}>
          <rect x={block.x} y={block.top} width={block.w} height={1000 - block.top} fill={ember ? (i % 2 ? "#1a0529" : "#240837") : i % 2 ? "#0f0d12" : "#141118"} />
          {Array.from({ length: Math.floor((960 - block.top) / 46) }).flatMap((_, row) =>
            Array.from({ length: Math.floor((block.w - 20) / 34) }).map((__, col) => {
              const n = noise(i * 971 + row * 31 + col * 7);
              return n < 0.84 ? null : <rect key={`${row}-${col}`} x={block.x + 16 + col * 34} y={block.top + 26 + row * 46} width="17" height="26" fill={lit[Math.floor(noise(n * 999) * lit.length)]} />;
            }),
          )}
        </g>
      ))}
    </>
  );
}

function Ears({ a, b, bg, bow }: { a: string; b: string; bg: string; bow?: boolean }) {
  return (
    <>
      <rect width="800" height="1000" fill={bg} />
      <path d="M265 1010C190 760 120 430 190 190 222 82 320 84 350 200c62 238 50 560 20 810Z" fill={a} />
      <path d="M288 1010C238 770 196 460 236 270c14-62 56-60 70 4 44 214 34 500 14 736Z" fill={b} />
      <path d="M450 1010c-20-190-14-360 40-500 40-104 150-120 236-40 62 58 46 120-40 118-96-2-120 60-126 160-6 90-10 170-14 262Z" fill={a} />
      <path d="M716 494c42 40 30 74-34 70-70-4-120 24-140 84 12-60 24-110 60-138 40-30 84-44 114-16Z" fill={b} />
      {bow && <path d="M400 880 210 790c-30-14-46 6-44 34l12 140c2 30 26 40 50 22Zm0 0 190-90c30-14 46 6 44 34l-12 140c-2 30-26 40-50 22Z" fill="#a30f2d" />}
    </>
  );
}

function Champion({ a, b, bg }: { a: string; b: string; bg: string }) {
  return (
    <>
      <rect width="800" height="1000" fill={bg} />
      <path d="M-100 760 900 180v150L-100 910Z" fill={b} />
      <path d="M-100 950 900 370v60L-100 1010Z" fill={a} />
      {Array.from({ length: 48 }).map((_, i) => ((i + Math.floor(i / 16)) % 2 ? null : <rect key={i} x={(i % 16) * 50} y={Math.floor(i / 16) * 50} width="50" height="50" fill={b} />))}
    </>
  );
}

function Girls({ a, b, bg }: { a: string; b: string; bg: string }) {
  return (
    <>
      <rect width="800" height="1000" fill={bg} />
      <circle cx="400" cy="380" r="290" fill={a} />
      <ellipse cx="400" cy="845" rx="290" ry="104" fill="none" stroke={b} strokeWidth="5" />
      <path d="M110 670h580" stroke={b} strokeWidth="5" />
      <path d="M262 180c96-60 214-60 300 24" fill="none" stroke={bg} strokeWidth="14" strokeLinecap="round" />
    </>
  );
}

function Paradise({ a, b, bg }: { a: string; b: string; bg: string }) {
  return (
    <>
      <rect width="800" height="1000" fill={bg} />
      <rect y="560" width="800" height="440" fill={b} />
      <circle cx="560" cy="330" r="120" fill={a} />
      {Array.from({ length: 17 }).map((_, i) => <path key={i} d={`M0 ${i * 60}h330v26H0Z`} fill="#14120e" />)}
      <path d="M330 0h16v1000h-16Z" fill="#14120e" />
    </>
  );
}

function Special({ a, bg }: { a: string; bg: string }) {
  return (
    <>
      <rect width="800" height="1000" fill={bg} />
      {[0, 60, 120].map((r) => <rect key={r} x="345" y="120" width="110" height="760" fill={a} transform={`rotate(${r} 400 500)`} />)}
    </>
  );
}

function Archive() {
  return (
    <>
      <rect width="800" height="1000" fill="#1a1a19" />
      {Array.from({ length: 20 }).map((_, i) => <rect key={i} x={30 + (i % 4) * 188} y={30 + Math.floor(i / 4) * 192} width="172" height="172" fill={`hsl(40 4% ${22 + Math.floor(noise(i + 3) * 40)}%)`} />)}
    </>
  );
}

function drawing(art: Art, a: string, b: string, bg: string, ember: boolean) {
  switch (art) {
    case "afterhours": return <AfterHours a={a} b={b} ember={ember} />;
    case "bunny": return <Ears a={a} b={b} bg={bg} />;
    case "girlsbunny": return <Ears a={a} b={bg} bg={bg} bow />;
    case "champion": return <Champion a={a} b={b} bg={bg} />;
    case "girls": return <Girls a={a} b={b} bg={bg} />;
    case "paradise": return <Paradise a={a} b={b} bg={bg} />;
    case "special": return <Special a={a} bg={bg} />;
    case "archive": return <Archive />;
  }
}

/**
 * Capa: a fotografia escolhida no painel ou, enquanto não houver uma,
 * o cartaz desenhado para a coleção. `own`: estamos numa página dessa coleção.
 */
export function Cover({ src, alt = "", collection: given, own, className, sizes, eager, contain }: { src?: string; alt?: string; collection?: Pick<Collection, "art" | "accent" | "accent2" | "bg" | "video">; own?: boolean; className?: string; sizes?: string; eager?: boolean; contain?: boolean }) {
  const collection = own ? given : plain(given);
  return (
    <div className={cn("shot", className)} style={src && collection ? { background: collection.accent2 } : undefined}>
      {src ? (
        <Img src={src} alt={alt} sizes={sizes} eager={eager} className={contain ? "object-contain" : "object-cover"} />
      ) : (
        <svg viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
          {collection ? drawing(collection.art, collection.accent, collection.accent2, collection.bg, isTitleFilm(collection.video)) : <Archive />}
        </svg>
      )}
    </div>
  );
}
