"use client";

import { useState } from "react";
import type { Lang, Zone } from "@/lib/store/types";
import { cn } from "@/lib/utils";
import { useSite } from "./state";

export function countryName(code: string, lang: Lang): string {
  try {
    return new Intl.DisplayNames([lang === "pt" ? "pt-PT" : "en-GB"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** País e destino numa só escolha quando só se entrega num país; em duas quando há vários. */
export function ZoneSelect({ zones, className }: { zones: Zone[]; className?: string }) {
  const { t, lang } = useSite();
  const countries = [...new Set(zones.map((z) => z.country))];
  const [country, setCountry] = useState(countries[0] ?? "");
  return (
    <div className={cn("grid gap-5 sm:grid-cols-2", className)}>
      <label className="block"><span className="text-sm">{t("País", "Country")}</span>
        <select value={country} onChange={(e) => setCountry(e.target.value)} className="field">{countries.map((c) => <option key={c} value={c}>{countryName(c, lang)}</option>)}</select>
      </label>
      <label className="block"><span className="text-sm">{t("Destino", "Destination")}</span>
        <select key={country} name="zone" required defaultValue="" className="field"><option value="" disabled>{t("Escolher", "Choose")}</option>{zones.filter((z) => z.country === country).map((z) => <option key={z.id} value={`${z.country}|${z.region}`}>{z.region}</option>)}</select>
      </label>
    </div>
  );
}
