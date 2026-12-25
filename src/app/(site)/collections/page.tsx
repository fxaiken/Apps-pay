import type { Metadata } from "next";
import { L } from "@/components/site/bits";
import { Cover, plain } from "@/components/site/cover";
import { pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/collections", (await getLang()) === "pt" ? "Coleções" : "Collections");
}

export default async function CollectionsPage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  return (
    <>
      <h1 className="bone bone-lg pad pt-10 pb-8 lg:pt-14">COLLECTIONS</h1>
      <ul>
        {store.collections.map((x) => plain(x)).map((c, i) => (
          <li key={c.id} className="tone" style={{ "--bg": c.bg, "--fg": c.fg } as React.CSSProperties}>
            <L href={`/collections/${c.id}`} className="group grid lg:grid-cols-12">
              <Cover src={c.cover} collection={c} eager={i === 0} sizes="(min-width:1024px) 58vw, 100vw" className={cn("shot-zoom aspect-[5/4] lg:aspect-auto lg:min-h-[78svh]", i % 2 ? "lg:order-2 lg:col-span-5" : "lg:col-span-7")} />
              <div className={cn("pad flex flex-col justify-between gap-10 py-8 lg:py-12", i % 2 ? "lg:col-span-7" : "lg:col-span-5")}>
                <p>{c.season ? `${t("Temporada", "Season")} ${c.season}` : c.status === "soon" ? t("Brevemente", "Coming soon") : ""}</p>
                <div>
                  <h2 className={cn("bone group-hover:underline", i % 2 ? "bone-xl" : "bone-lg")}>{c.name}</h2>
                  <p className="lead mt-4 max-w-md">{pick(lang, c.tagline)}</p>
                </div>
              </div>
            </L>
          </li>
        ))}
        <li className="tone tone-white"><L href="/archive" className="pad group block py-16"><h2 className="bone bone-lg group-hover:underline">THE ARCHIVE</h2></L></li>
      </ul>
    </>
  );
}
