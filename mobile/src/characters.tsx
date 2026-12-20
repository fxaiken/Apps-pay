// Personagens do Sumiço (desenho próprio): o fugitivo de capuz e o caçador com lanterna.

export function Hider({ size = 120, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="hd-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4fd8ff" />
          <stop offset="1" stopColor="#1e6bff" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#000" opacity=".35" />
      {/* corpo / casaco */}
      <path d="M30 108c0-26 12-44 30-44s30 18 30 44z" fill="url(#hd-body)" />
      <path d="M60 64v44" stroke="#0b2a66" strokeWidth="3" opacity=".5" />
      {/* capuz */}
      <path d="M34 52c0-18 12-32 26-32s26 14 26 32c0 10-6 18-12 20H46c-6-2-12-10-12-20z" fill="url(#hd-body)" />
      <path d="M42 54c0-12 8-22 18-22s18 10 18 22c0 7-4 12-8 13H50c-4-1-8-6-8-13z" fill="#0b1433" />
      {/* olhos */}
      <ellipse cx="53" cy="54" rx="3.6" ry="4.4" fill="#fff" />
      <ellipse cx="67" cy="54" rx="3.6" ry="4.4" fill="#fff" />
      <circle cx="54.5" cy="55" r="1.8" fill="#0b1433" />
      <circle cx="68.5" cy="55" r="1.8" fill="#0b1433" />
      {/* dedo nos lábios: shhh */}
      <rect x="58" y="58" width="5" height="12" rx="2.5" fill="#ffd2b0" />
      <circle cx="60.5" cy="72" r="5" fill="#ffd2b0" />
    </svg>
  );
}

export function Hunter({ size = 120, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="hn-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a7a" />
          <stop offset="1" stopColor="#c4123f" />
        </linearGradient>
        <linearGradient id="hn-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3a8" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff3a8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="54" cy="112" rx="30" ry="5" fill="#000" opacity=".35" />
      {/* feixe da lanterna */}
      <path d="M86 70 L120 52 L120 96 Z" fill="url(#hn-beam)" />
      {/* corpo */}
      <path d="M24 108c0-26 12-42 30-42s30 16 30 42z" fill="url(#hn-body)" />
      {/* cabeça */}
      <circle cx="54" cy="46" r="20" fill="#ffd2b0" />
      {/* boné */}
      <path d="M33 42c0-14 9-22 21-22s21 8 21 22z" fill="#2a0a14" />
      <path d="M54 40h30c0 4-3 6-8 6H54z" fill="#2a0a14" />
      <circle cx="54" cy="29" r="3" fill="#ff5a7a" />
      {/* olhos determinados */}
      <path d="M44 46l8 2M64 46l-8 2" stroke="#2a0a14" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="48" cy="51" r="2.4" fill="#2a0a14" />
      <circle cx="61" cy="51" r="2.4" fill="#2a0a14" />
      <path d="M49 59q5 3 10 0" stroke="#2a0a14" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* braço + lanterna */}
      <path d="M70 80l12-8" stroke="#c4123f" strokeWidth="9" strokeLinecap="round" />
      <rect x="78" y="64" width="12" height="10" rx="2" transform="rotate(-28 84 69)" fill="#3a3f4f" />
      <circle cx="89" cy="66" r="3.5" fill="#fff3a8" />
    </svg>
  );
}

/** Radar animado (fundo do ecrã inicial). */
export function RadarSweep({ size = 260 }: { size?: number }) {
  return (
    <div className="radar-sweep" style={{ width: size, height: size }} aria-hidden="true">
      <div className="ring r1" />
      <div className="ring r2" />
      <div className="ring r3" />
      <div className="beam" />
      <span className="blip b1" />
      <span className="blip b2" />
      <span className="blip b3" />
    </div>
  );
}

const AVATAR_COLORS = [
  ["#7c4dff", "#3d5afe"],
  ["#00c6ff", "#0072ff"],
  ["#ff6a88", "#ff2d55"],
  ["#ffb347", "#ff7a18"],
  ["#43e97b", "#16a085"],
  ["#f093fb", "#c471f5"],
];

export function Avatar({ name, role }: { name: string; role?: string }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] =
    role === "cacador" ? ["#ff5a7a", "#c4123f"] : role === "fugitivo" ? ["#4fd8ff", "#1e6bff"] : AVATAR_COLORS[h % AVATAR_COLORS.length];
  return (
    <span className="avatar" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      {(name[0] ?? "?").toUpperCase()}
    </span>
  );
}
