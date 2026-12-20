export function Logo({ size = 88, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c4dff" />
          <stop offset="1" stopColor="#3d5afe" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="24" fill="url(#lg)" />
      <circle cx="48" cy="48" r="30" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" />
      <circle cx="48" cy="48" r="18" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" />
      <path d="M48 48 L48 18 A30 30 0 0 1 74 33 Z" fill="#fff" fillOpacity=".35" />
      <path d="M36 62c0-10 5-18 12-18s12 8 12 18" fill="#fff" />
      <circle cx="48" cy="37" r="7" fill="#fff" />
      <rect x="38" y="35" width="20" height="5" rx="2.5" fill="#1a1a2e" />
    </svg>
  );
}

export const fmt = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};

export const meters = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} km` : `${m} m`);

export function Choice<T extends number>({
  label,
  value,
  options,
  format,
  onChange,
}: {
  label: string;
  value: T;
  options: T[];
  format: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <div className="choice">
      <div className="label">{label}</div>
      <div className="chips">
        {options.map((o) => (
          <button key={o} type="button" className={o === value ? "active" : ""} onClick={() => onChange(o)}>
            {format(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

const CONFETTI_COLORS = ["#ffc83d", "#3dd6ff", "#ff3d6e", "#8f6bff", "#43e97b", "#fff"];

/** Confetis para quem ganha (posições determinísticas: nada de aleatório durante o render). */
export function Confetti({ count = 46 }: { count?: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${((i * 53) % 100) / 60}s`,
            animationDuration: `${2.2 + ((i * 29) % 10) / 8}s`,
          }}
        />
      ))}
    </div>
  );
}
