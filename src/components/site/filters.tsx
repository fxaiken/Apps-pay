"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { href } from "@/lib/store/i18n";
import { useSite } from "./state";

interface Group {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

/** Os filtros vivem no endereço: podem ser partilhados e o botão de voltar funciona. */
export function ShopFilters({ groups, current, count }: { groups: Group[]; current: Record<string, string>; count: number }) {
  const { t, lang } = useSite();
  const router = useRouter();
  const [pending, start] = useTransition();
  const active = Object.entries(current).filter(([k, v]) => v && k !== "q" && k !== "sort").length;
  function set(key: string, value: string) {
    const params = new URLSearchParams(Object.entries({ ...current, [key]: value }).filter(([, v]) => v));
    start(() => router.replace(`${href(lang, "/shop")}${params.size ? `?${params}` : ""}`, { scroll: false }));
  }
  return (
    <div className="line my-8 border-y py-3" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <details className="flex-1 basis-60" open={active > 0 || undefined}>
          <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center font-semibold">{t("Filtrar", "Filter")}{active > 0 && ` (${active})`}</summary>
          <div className="grid gap-6 pt-3 pb-4 sm:grid-cols-2 lg:grid-cols-4">
            {groups.filter((g) => g.options.length > 1 || current[g.key]).map((group) => (
              <fieldset key={group.key}>
                <legend className="mb-2 text-sm">{group.label}</legend>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((o) => {
                    const on = current[group.key] === o.value;
                    return <button key={o.value} type="button" aria-pressed={on} onClick={() => set(group.key, on ? "" : o.value)} className="chip">{o.label}</button>;
                  })}
                </div>
              </fieldset>
            ))}
            <label className="flex min-h-11 items-center gap-2.5 self-end">
              <input type="checkbox" checked={Boolean(current.stock)} onChange={(e) => set("stock", e.target.checked ? "1" : "")} className="size-5 accent-current" />
              {t("Só o que posso comprar já", "Only what I can buy now")}
            </label>
          </div>
        </details>
        <label className="flex items-center gap-2 self-start">
          <span className="sr-only">{t("Ordenar", "Sort")}</span>
          <select value={current.sort} onChange={(e) => set("sort", e.target.value)} className="min-h-11 cursor-pointer bg-transparent">
            <option value="">{t("Mais recentes", "Newest")}</option>
            <option value="up">{t("Preço: mais baixo", "Price: low to high")}</option>
            <option value="down">{t("Preço: mais alto", "Price: high to low")}</option>
          </select>
        </label>
        <p role="status" className="num quiet flex min-h-11 items-center self-start">{count === 1 ? t("1 peça", "1 piece") : t(`${count} peças`, `${count} pieces`)}</p>
      </div>
    </div>
  );
}
