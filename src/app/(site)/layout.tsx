import type { Metadata } from "next";
import Image from "next/image";
import { ViewTransition } from "react";
import { PageView } from "@/components/site/bits";
import { archivo, bone } from "@/components/site/fonts";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { SiteProvider } from "@/components/site/state";
import { instagramProfile } from "@/lib/store/instagram";
import { paymentsAvailable } from "@/lib/store/paysuite";
import { getUser } from "@/lib/store/auth";
import { brand } from "@/lib/store/config";
import { blackoutOn, siteUrl, requestTime } from "@/lib/store/content";
import { pick } from "@/lib/store/i18n";
import { getRates } from "@/lib/store/rates";
import { getLang, getStore } from "@/lib/store/request";
import "./site.css";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${brand.mark} · ${brand.line}`, template: `%s · ${brand.mark}` },
    description: pick(lang, brand.description),
    openGraph: { siteName: brand.mark, type: "website", locale: lang === "pt" ? "pt_PT" : "en_GB", images: ["/brand/og.png"] },
    twitter: { card: "summary_large_image" },
  };
}

/** Só na primeira visita do separador, só na página inicial, e desaparece ao primeiro toque. */
const INTRO = `try{if(/^\\/(en)?\\/?$/.test(location.pathname)&&!sessionStorage.nrIntro){sessionStorage.nrIntro=1;var h=document.documentElement;h.dataset.intro="";var x=function(){delete h.dataset.intro};["pointerdown","keydown","wheel"].forEach(function(e){addEventListener(e,x,{once:true,passive:true})});setTimeout(x,1600)}}catch(e){}`;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [lang, store, user, rates] = await Promise.all([getLang(), getStore(), getUser(), getRates()]);
  const { settings } = store;
  const now = requestTime();
  const banner = store.docs.banner.find((b) => b.active && (!b.startsAt || Date.parse(b.startsAt) <= now) && (!b.endsAt || Date.parse(b.endsAt) > now));
  const dark = blackoutOn(settings);
  return (
    <div className={`nr ${archivo.variable} ${bone.variable}`}>
      {settings.intro && !dark && (
        <>
          <script dangerouslySetInnerHTML={{ __html: INTRO }} />
          <div className="intro" aria-hidden="true"><Image src={brand.logo} alt="" width={1000} height={205} unoptimized loading="eager" className="h-auto w-[min(64vw,34rem)] invert" /></div>
        </>
      )}
      <SiteProvider lang={lang} rates={rates} currencies={settings.currencies} signedIn={Boolean(user)} instagram={paymentsAvailable() ? "" : instagramProfile(settings.instagram)}>
        <Header
          collections={store.collections.map(({ id, name, cover, art, accent, accent2, bg, video }) => ({ id, name, cover, art, accent, accent2, bg, video }))}
          languages={settings.languages}
          banner={banner && { text: pick(lang, banner.text), href: banner.href }}
          assistant={Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)}
          minimal={dark}
        />
        <main id="main"><ViewTransition>{children}</ViewTransition></main>
        <Footer store={store} lang={lang} converted={Boolean(rates.EUR) && settings.currencies.length > 1} />
        <PageView />
      </SiteProvider>
    </div>
  );
}
