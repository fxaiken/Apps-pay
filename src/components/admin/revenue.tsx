"use client";

import { useState } from "react";
import { money } from "@/lib/store/i18n";

const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

/** Receita por dia: uma só série, por isso uma só cor e sem legenda. */
export function RevenueChart({ days }: { days: { day: string; revenue: number; sales: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...days.map((d) => d.revenue), 1);
  const picked = at === null ? null : days[at];
  return (
    <div>
      <p className="quiet h-6 text-sm" aria-live="polite">{picked ? <><strong className="text-[#0b0a08]">{money(picked.revenue)}</strong>, {picked.sales} {picked.sales === 1 ? "venda" : "vendas"} em {short(picked.day)}</> : `Máximo num dia: ${money(max === 1 ? 0 : max)}`}</p>
      <div className="mt-2 flex h-44 items-stretch border-b border-[#8d8a82]" onPointerLeave={() => setAt(null)}>
        {days.map((d, i) => (
          <button key={d.day} type="button" aria-label={`${short(d.day)}: ${money(d.revenue)}, ${d.sales} vendas`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)} className="flex min-w-0 flex-1 items-end justify-center px-px">
            <span style={{ height: d.revenue ? `max(3px, ${(d.revenue / max) * 100}%)` : 0 }} className={`block w-full max-w-6 rounded-t ${at === i ? "bg-[#0b0a08]" : "bg-[#5d5a53]"}`} />
          </button>
        ))}
      </div>
      <div className="quiet mt-1 flex justify-between text-sm"><span>{short(days[0].day)}</span><span>{short(days[days.length - 1].day)}</span></div>
      <details className="mt-3"><summary className="link w-fit">Ver em tabela</summary><div className="max-h-72 overflow-auto"><table><thead><tr><th>Dia</th><th>Receita</th><th>Vendas</th></tr></thead><tbody>{days.map((d) => <tr key={d.day}><td>{short(d.day)}</td><td>{money(d.revenue)}</td><td>{d.sales}</td></tr>)}</tbody></table></div></details>
    </div>
  );
}
