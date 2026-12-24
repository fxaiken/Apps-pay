import type { MetadataRoute } from "next";
import { buildStore, siteUrl } from "@/lib/store/content";
import { href } from "@/lib/store/i18n";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const store = await buildStore(false);
  const site = siteUrl();
  const paths = [
    "/", "/shop", "/collections", "/episodes", "/world", "/archive", "/members", "/support", "/privacy",
    ...store.products.map((p) => `/shop/${p.id}`), ...store.collections.map((c) => `/collections/${c.id}`), ...store.episodes.map((e) => `/episodes/${e.id}`),
    ...store.docs.article.filter((a) => a.status === "live").map((a) => `/world/${a.id}`),
  ];
  return paths.map((path) => ({ url: `${site}${path}`, alternates: { languages: { pt: `${site}${path}`, en: `${site}${href("en", path)}` } } }));
}
