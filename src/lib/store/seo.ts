import "server-only";
import type { Metadata } from "next";
import { siteUrl } from "./content";
import { href } from "./i18n";
import { getLang } from "./request";

/** Metadados com as duas versões de língua ligadas entre si. */
export async function pageMeta(path: string, title?: string, description?: string, image?: string): Promise<Metadata> {
  const lang = await getLang();
  const text = description?.replace(/\s+/g, " ").trim().slice(0, 170) || undefined;
  return {
    ...(title ? { title } : {}),
    ...(text ? { description: text } : {}),
    alternates: { canonical: href(lang, path), languages: { pt: path, en: href("en", path), "x-default": path } },
    ...(image && !image.endsWith(".svg") ? { openGraph: { title, description: text, images: [image] } } : {}),
  };
}

export const absolute = (path: string) => (path.startsWith("http") ? path : `${siteUrl()}${path}`);

/** JSON seguro dentro de <script>. */
export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
