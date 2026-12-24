import Image from "next/image";
import { brand } from "@/lib/store/config";
import type { Store } from "@/lib/store/content";
import type { Lang } from "@/lib/store/types";
import { tx } from "@/lib/store/i18n";
import { L, Notify } from "./bits";
import { Switches } from "./header";

export function Footer({ store, lang, converted }: { store: Store; lang: Lang; converted: boolean }) {
  const t = tx(lang);
  const { settings } = store;
  const social = ([["Instagram", settings.instagram], ["TikTok", settings.tiktok], ["Spotify", settings.spotify], ["YouTube", settings.youtube]] as const).filter(([, url]) => url);
  const columns: [string, [string, string][]][] = [
    [t("Loja", "Shop"), [[t("Tudo", "Everything"), "/shop"], [t("Coleções", "Collections"), "/collections"], [t("Episódios", "Episodes"), "/episodes"], [t("Arquivo", "Archive"), "/archive"]]],
    [t("Apoio", "Support"), [[t("Seguir encomenda", "Track an order"), "/support#track"], [t("Entregas", "Delivery"), "/support#entregas"], [t("Falar connosco", "Contact us"), "/support#contacto"], [t("Privacidade", "Privacy"), "/privacy"]]],
    ["NIGHTRAID", [["NIGHTRAID World", "/world"], ["Members Club", "/members"], [t("A minha conta", "My account"), "/account"]]],
  ];
  return (
    <footer className="tone tone-ink line border-t">
      <div className="pad grid gap-12 pt-16 pb-10 lg:grid-cols-[1.2fr_2fr]">
        <Notify topic="newsletter" label={t("Um email por lançamento. Mais nada.", "One email per release. Nothing else.")} />
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
          {columns.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2 className="font-semibold">{title}</h2>
              <ul className="mt-2">{links.map(([name, path]) => <li key={path}><L href={path} className="quiet inline-flex min-h-10 items-center hover:text-[var(--fg)] hover:underline">{name}</L></li>)}</ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="pad"><Image src={brand.logo} alt="" width={1000} height={205} unoptimized className="h-auto w-full invert" /></div>
      <div className="pad quiet flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6 text-sm">
        <p>{brand.mark} {brand.line}</p>
        {social.length > 0 && <p className="flex gap-5">{social.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener" className="link inline-flex min-h-11 items-center">{name}</a>)}</p>}
        {converted && (
          <p>{t("Cobramos em meticais. Conversões indicativas:", "We charge in meticais. Conversions are indicative:")} <a className="link" href="https://www.exchangerate-api.com" rel="noopener">Rates By Exchange Rate API</a></p>
        )}
        <Switches languages={settings.languages} />
      </div>
    </footer>
  );
}
