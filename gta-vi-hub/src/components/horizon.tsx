/** Ilustração original: pôr do sol sobre a água. */
export const Horizon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 600 300" preserveAspectRatio="xMidYMax slice" aria-hidden>
    <defs>
      <linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a0b33" /><stop offset=".45" stopColor="#6b1f7a" /><stop offset=".75" stopColor="#ff4f8d" /><stop offset="1" stopColor="#ffa257" /></linearGradient>
      <linearGradient id="hd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ff5f8f" /></linearGradient>
      <linearGradient id="hw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a1a66" /><stop offset="1" stopColor="#0b0916" /></linearGradient>
      <clipPath id="hc"><rect width="600" height="200" /></clipPath><clipPath id="hr"><circle cx="438" cy="178" r="82.5" /></clipPath>
    </defs>
    <rect width="600" height="202" fill="url(#hs)" />
    <g clipPath="url(#hc)"><circle cx="438" cy="178" r="82" fill="url(#hd)" /><g clipPath="url(#hr)">{[150, 165, 179, 192].map((y, i) => <rect key={y} x="340" y={y} width="200" height={2 + i * 1.4} fill="#e2497f" opacity=".75" />)}</g></g>
    <path d="M0 200V168h14v-20h20v28h12v-46h22v36h16v-58h18v44h10v-26h26v52h18v-34h16v40h20v-18h24v34z" fill="#150a28" />
    <rect y="200" width="600" height="100" fill="url(#hw)" />
    {[[438, 206, 120], [430, 215, 92], [446, 225, 70], [436, 237, 46], [440, 250, 26]].map(([x, y, w]) => <rect key={y} x={x - w / 2} y={y} width={w} height="2.6" rx="1.3" fill="#ff8f77" opacity=".7" />)}
    <g fill="#0b0614"><path d="M548 300q-5-70 6-134l5 1q-9 66 0 133z" /><path d="M556 168q-30-26-58-6 30-8 56 9-34 0-44 26 20-20 46-23-6 20 4 36 0-22 3-36 22 4 34 26-2-26-30-31 22-10 40 4-14-24-42-9 10-20 30-22-28-10-39 26z" /></g>
  </svg>
);
