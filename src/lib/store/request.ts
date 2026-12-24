import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getUser } from "./auth";
import { buildStore } from "./content";
import { tx } from "./i18n";
import type { Lang } from "./types";

/** A língua vem do endereço (/en/…); o proxy passa-a neste cabeçalho. */
export const getLang = cache(async (): Promise<Lang> => ((await headers()).get("x-nr-lang") === "en" ? "en" : "pt"));

export const getTx = async () => tx(await getLang());

export const getStore = cache(async () => buildStore(Boolean(await getUser())));

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

/** Pedidos que alteram dados só são aceites vindos do próprio site. */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return h.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === (h.get("x-forwarded-host") ?? h.get("host"));
  } catch {
    return false;
  }
}

export const cookieValue = async (name: string) => (await cookies()).get(name)?.value;
