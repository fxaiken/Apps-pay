"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore, type ComponentProps, type FormEvent } from "react";
import { href as localize } from "@/lib/store/i18n";
import { cn } from "@/lib/utils";
import { seenStore, track, useSite } from "./state";

/** Link interno na língua atual. */
export function L({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { lang } = useSite();
  return <Link href={localize(lang, href)} {...props} />;
}

export function Img({ src, alt, className, sizes = "100vw", eager }: { src: string; alt: string; className?: string; sizes?: string; eager?: boolean }) {
  // Uma fotografia que não carrega deixa o fundo limpo em vez do ícone partido do navegador.
  const [broken, setBroken] = useState("");
  if (broken === src) return alt ? <span className="sr-only">{alt}</span> : null;
  return <Image ref={(el) => { if (el?.complete && !el.naturalWidth && el.currentSrc) setBroken(src); }} onError={() => setBroken(src)} src={src} alt={alt} fill sizes={sizes} unoptimized={src.endsWith(".svg")} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} className={className} />;
}

export function Price({ mzn, was, className }: { mzn: number | null; was?: number | null; className?: string }) {
  const { price, t } = useSite();
  if (mzn === null) return <span className={cn("quiet", className)}>{t("Preço por anunciar", "Price to be announced")}</span>;
  return (
    <span className={cn("num", className)}>
      {was && was > mzn ? (
        <>
          <span className="sr-only">{t("Antes", "Was")} </span>
          <s className="quiet mr-2">{price(was)}</s>
          <span className="sr-only">{t("Agora", "Now")} </span>
        </>
      ) : null}
      {price(mzn)}
    </span>
  );
}

export function FavButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const { favs, toggleFav, t } = useSite();
  const on = favs.includes(id);
  return (
    <button type="button" aria-pressed={on} onClick={() => toggleFav(id)} className={cn("link min-h-11 text-left", className)}>
      {on ? t("Guardado", "Saved") : t("Guardar", "Save")}
      <span className="sr-only">: {name}</span>
    </button>
  );
}

const never = () => () => undefined;
let nowCache = 0;
const tick = (listener: () => void) => {
  const timer = setInterval(() => {
    nowCache = Date.now();
    listener();
  }, 1000);
  return () => clearInterval(timer);
};

/** Contagem decrescente. Quando chega a zero recarrega a página, que já mostra o lançamento. */
export function Countdown({ to, className, reload = true }: { to: string; className?: string; reload?: boolean }) {
  const { t } = useSite();
  const now = useSyncExternalStore(tick, () => (nowCache ||= Date.now()), () => 0);
  const left = Math.max(0, Date.parse(to) - now);
  const done = now > 0 && left === 0;
  useEffect(() => {
    if (!done || !reload) return;
    const timer = setTimeout(() => location.reload(), 1500 + Math.random() * 3000);
    return () => clearTimeout(timer);
  }, [done, reload]);
  const s = Math.floor(left / 1000);
  const parts: [number, string][] = [
    [Math.floor(s / 86400), t("dias", "days")], [Math.floor(s / 3600) % 24, t("horas", "hours")], [Math.floor(s / 60) % 60, t("min", "min")], [s % 60, t("seg", "sec")],
  ];
  return (
    <div role="timer" className={cn("num flex gap-[clamp(0.9rem,3vw,2.5rem)]", className)}>
      {parts.map(([n, label]) => (
        <span key={label} className="flex flex-col">
          <span className="wide text-[clamp(2rem,6vw,5rem)]">{now ? String(n).padStart(2, "0") : "--"}</span>
          <span className="quiet text-sm">{label}</span>
        </span>
      ))}
    </div>
  );
}

/** Inscrição em avisos, com consentimento explícito. */
export function Notify({ topic, label, className }: { topic: string; label?: string; className?: string }) {
  const { t, lang } = useSite();
  const [state, setState] = useState<"idle" | "busy" | "done" | "mailed" | "error" | "off">("idle");
  const id = useId();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState("busy");
    const res = await fetch("/api/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.get("email"), consent: form.get("consent") === "on", topic, lang }),
    }).catch(() => null);
    const mailed = res?.ok && ((await res.json().catch(() => null)) as { mailed?: boolean } | null)?.mailed;
    setState(mailed ? "mailed" : res?.ok ? "done" : res?.status === 503 ? "off" : "error");
  }
  if (state === "mailed") {
    return <p role="status" className={cn("lead", className)}>{t("Ficaste na lista. Enviámos-te um email; se não o vires, procura no spam.", "You’re on the list. We’ve sent you an email; if you can’t see it, check your spam.")}</p>;
  }
  if (state === "done") {
    return <p role="status" className={cn("lead", className)}>{t("Ficaste na lista. Só te escrevemos sobre isto.", "You’re on the list. We’ll only write about this.")}</p>;
  }
  return (
    <form onSubmit={submit} className={cn("w-full max-w-md", className)}>
      <label htmlFor={`${id}-e`} className="block font-semibold">{label ?? t("Avisem-me quando abrir", "Tell me when it opens")}</label>
      <div className="mt-1 flex items-end gap-4">
        <input id={`${id}-e`} name="email" type="email" required autoComplete="email" placeholder="email" className="field min-w-0 flex-1" aria-describedby={`${id}-s`} />
        <button type="submit" disabled={state === "busy"} className="link min-h-12 shrink-0 font-semibold">{t("Inscrever", "Sign up")}</button>
      </div>
      <label className="quiet mt-3 flex min-h-6 items-start gap-2.5 text-sm">
        <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-current" />
        <span>
          {t("Aceito receber este aviso por email. Posso sair quando quiser.", "I agree to get this notice by email. I can leave at any time.")}{" "}
          <L href="/privacy" className="link">{t("Privacidade", "Privacy")}</L>
        </span>
      </label>
      <p id={`${id}-s`} role="status" className="mt-2 min-h-5 text-sm">
        {state === "error" && t("Não deu. Confirma o email e tenta de novo.", "That didn’t work. Check the email and try again.")}
        {state === "off" && t("As inscrições estão indisponíveis neste momento.", "Sign-ups are unavailable right now.")}
      </p>
    </form>
  );
}

export function Share({ title }: { title: string }) {
  const { t } = useSite();
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = location.href.split("?")[0];
    if (navigator.share) return void navigator.share({ title, url }).catch(() => undefined);
    await navigator.clipboard.writeText(url).then(() => setCopied(true), () => undefined);
  }
  return (
    <button type="button" onClick={share} className="link min-h-11">
      <span aria-live="polite">{copied ? t("Link copiado", "Link copied") : t("Partilhar", "Share")}</span>
    </button>
  );
}

export function PageView({ product }: { product?: string }) {
  const path = usePathname();
  useEffect(() => {
    if (!product) track("view");
  }, [path, product]);
  useEffect(() => {
    if (product) seenStore.write([product, ...seenStore.read().filter((p) => p !== product)].slice(0, 12));
  }, [product]);
  return null;
}

/** Vídeo de fundo: nunca tem som e não arranca com movimento reduzido ou poupança de dados. */
export function Film({ src, poster, className, control = "absolute right-[var(--pad)] bottom-4 z-10 text-white" }: { src: string; poster?: string; className?: string; control?: string }) {
  const { t } = useSite();
  const [el, setEl] = useState<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (el && !connection?.saveData && !matchMedia("(prefers-reduced-motion: reduce)").matches) el.play().catch(() => undefined);
  }, [el]);
  return (
    <>
      <video ref={setEl} src={src} poster={poster || undefined} muted loop playsInline preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className={className} />
      <button type="button" onClick={() => (playing ? el?.pause() : void el?.play())} className={cn("link min-h-11", control)}>
        {playing ? t("Parar vídeo", "Pause film") : t("Ver vídeo", "Play film")}
      </button>
    </>
  );
}

/** Menos, quantidade, mais. Nunca passa do que há em stock. */
export function Stepper({ value, min = 1, max, onChange }: { value: number; min?: number; max: number; onChange: (value: number) => void }) {
  const { t } = useSite();
  return (
    <div className="line flex w-fit items-center border">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} className="size-11 cursor-pointer disabled:cursor-default disabled:opacity-35" aria-label={t("Menos um", "One less")}>−</button>
      <span className="num w-7 text-center" aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} className="size-11 cursor-pointer disabled:cursor-default disabled:opacity-35" aria-label={t("Mais um", "One more")}>+</button>
    </div>
  );
}

export function TitleFilm({ src, className }: { src: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Film src={src} poster={src.replace(/\.mp4$/, ".webp")} className="film-title aspect-[16/8] w-full object-cover" control="absolute right-[7.5%] bottom-0 text-sm" />
    </div>
  );
}

export const useMounted = () => useSyncExternalStore(never, () => true, () => false);
