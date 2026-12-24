import type { Metadata } from "next";
import { L } from "@/components/site/bits";
import { EpisodeRow } from "@/components/site/episode";
import { pick, tx } from "@/lib/store/i18n";
import { getLang, getStore } from "@/lib/store/request";
import { pageMeta } from "@/lib/store/seo";

export async function generateMetadata(): Promise<Metadata> {
  return pageMeta("/members", "Members Club");
}

export default async function MembersPage() {
  const [lang, store] = await Promise.all([getLang(), getStore()]);
  const t = tx(lang);
  const open = store.episodes.filter((e) => e.state === "members" || (e.membersAt && e.state === "soon") || e.secret);
  return (
    <div className="pad pt-10 pb-24 lg:pt-14">
      <h1 className="bone bone-xl">NIGHTRAID<br />MEMBERS CLUB</h1>
      <div className="mt-10 grid gap-12 lg:mt-20 lg:grid-cols-12">
        <div className="flex flex-col items-start gap-6 lg:col-span-4">
          <p className="lead">{t("Uma conta chega. É grátis e não há níveis.", "An account is all it takes. It’s free and there are no tiers.")}</p>
          <L href={store.member ? "/account/early" : "/account/login"} className="btn">{store.member ? t("Ver o meu acesso", "See my access") : t("Entrar no clube", "Join the club")}</L>
        </div>
        <ul className="lg:col-span-7 lg:col-start-6">
          {store.docs.benefit.filter((b) => b.active).map((b) => (
            <li key={b.id} className="line border-t py-6 last:border-b sm:grid sm:grid-cols-2 sm:gap-8"><h2 className="wide wide-md">{pick(lang, b.title)}</h2><p className="quiet mt-2 sm:mt-1">{pick(lang, b.text)}</p></li>
          ))}
        </ul>
      </div>
      {open.length > 0 && <section className="mt-20"><h2 className="wide wide-md mb-5">{t("Agora para membros", "For members now")}</h2><ul>{open.map((e) => <EpisodeRow key={e.id} episode={e} lang={lang} />)}</ul></section>}
    </div>
  );
}
