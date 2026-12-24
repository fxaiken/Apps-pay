import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/store/content";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const private_ = ["/admin", "/api/", "/analisador", "/configurar", "/account", "/checkout", "/unsubscribe"];
  return { rules: { userAgent: "*", allow: "/", disallow: [...private_, ...private_.map((p) => `/en${p}`)] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
