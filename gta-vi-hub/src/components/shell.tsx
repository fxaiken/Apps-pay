"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, Car, Compass, Heart, House, LayoutGrid, ListChecks, Map as MapIcon, MessagesSquare, Package, Search, Settings, Shield, Sparkles, Target, Timer, User, Warehouse, Wallet, WifiOff } from "lucide-react";
import type { Entity } from "@/lib/types";
import { search } from "@/lib/search";
import { title } from "@/lib/text";
import { hiddenBySpoiler } from "@/lib/progress";
import { HOSTED } from "@/lib/platform";
import { AppProvider, useApp } from "./app-context";
import { EntityHost, useArea } from "./entity";
import { cat } from "./labels";
import { Button, cx, Sheet } from "./ui";

export function useNav() {
  const { L, status } = useApp();
  return [
    { href: "/", icon: House, t: L("Início", "Home", "Inicio") },
    { href: "/map", icon: MapIcon, t: L("Mapa", "Map", "Mapa") },
    { href: "/assistant", icon: Sparkles, t: L("Assistente", "Assistant", "Asistente") },
    { href: "/missions", icon: ListChecks, t: L("Missões", "Missions", "Misiones") },
    { href: "/plan", icon: Timer, t: L("O que fazer agora", "What to do now", "Qué hacer ahora") },
    { href: "/operations", icon: Target, t: L("Operações", "Operations", "Operaciones") },
    { href: "/vehicles", icon: Car, t: L("Veículos", "Vehicles", "Vehículos") },
    { href: "/garage", icon: Warehouse, t: L("A minha garagem", "My garage", "Mi garaje") },
    { href: "/finance", icon: Wallet, t: L("Finanças", "Finance", "Finanzas") },
    { href: "/market", icon: Package, t: L("Inventário e venda", "Inventory and market", "Inventario y venta") },
    { href: "/couple", icon: Heart, t: "Jason & Lucia" },
    { href: "/secrets", icon: Compass, t: L("Segredos e 100%", "Secrets and 100%", "Secretos y 100%") },
    ...(HOSTED ? [] : [{ href: "/community", icon: MessagesSquare, t: L("Comunidade", "Community", "Comunidad") }]),
    { href: "/profile", icon: User, t: L("Perfil", "Profile", "Perfil") },
    { href: "/sources", icon: BookOpen, t: L("Fontes e aviso", "Sources and notice", "Fuentes y aviso") },
    ...(status.user && status.user.role !== "user" ? [{ href: "/admin", icon: Shield, t: L("Administração", "Admin", "Administración") }] : []),
  ];
}

function SearchSheet({ onClose }: { onClose: () => void }) {
  const { L, ix, lang, open, p } = useApp(); const area = useArea(); const router = useRouter();
  const [q, setQ] = useState("");
  const hits = ix && q.trim() ? search(ix, q, { limit: 30 }) : [];
  const go = (e: Entity) => { onClose(); setTimeout(() => open(e.id), 0); };
  return (
    <Sheet title={L("Pesquisar", "Search", "Buscar")} onClose={onClose} wide>
      <form onSubmit={(ev) => { ev.preventDefault(); if (hits[0]) go(hits[0].e); }}>
        <input autoFocus type="search" value={q} onChange={(ev) => setQ(ev.target.value)} aria-label={L("Pesquisar", "Search", "Buscar")} placeholder={L("Urus, código do cofre, Moses…", "Urus, safe code, Moses…", "Urus, código de la caja, Moses…")} className="field" />
      </form>
      <ul className="mt-3 min-h-40">
        {hits.map(({ e }) => <li key={e.id}><button type="button" onClick={() => go(e)} className="flex min-h-13 w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-s2"><span className="min-w-0"><span className="block truncate font-medium">{hiddenBySpoiler(e, p) ? L("Conteúdo com spoilers", "Contains spoilers", "Contiene spoilers") : title(e, lang)}</span><span className="block truncate text-sm text-dim">{[e.d.real, area(e)].filter(Boolean).join(" · ")}</span></span><span className="shrink-0 text-sm text-dim">{cat(e.type, lang)}</span></button></li>)}
        {q.trim() && !hits.length && <li className="py-6 text-center text-dim"><p>{L("Sem resultados na base de dados.", "No results in the database.", "Sin resultados en la base de datos.")}</p><Button className="mt-3" onClick={() => { onClose(); router.push(`/assistant?q=${encodeURIComponent(q)}`); }}>{L("Perguntar ao assistente", "Ask the assistant", "Preguntar al asistente")}</Button></li>}
      </ul>
    </Sheet>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const nav = useNav(); const path = usePathname();
  const { L, online, message, ix, dataError, reloadData } = useApp();
  const [find, setFind] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) { e.preventDefault(); setFind(true); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  const tabs = [nav[0], nav[1], nav[2], nav[3], { href: "/more", icon: LayoutGrid, t: L("Mais", "More", "Más") }];
  return (
    <div className="lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">{L("Ir para o conteúdo", "Skip to content", "Ir al contenido")}</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-white/8 bg-[#0a0810] px-3 py-5 lg:flex">
        <Link href="/" className="mb-5 px-3 text-[1.05rem] font-bold leading-tight tracking-tight">GTA VI<span className="block bg-sun bg-clip-text text-transparent">Intelligence Hub</span></Link>
        <nav aria-label={L("Principal", "Main", "Principal")} className="space-y-0.5">{nav.map((n) => <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cx("flex min-h-10 items-center gap-3 rounded-xl px-3 text-[0.93rem] font-medium", active(n.href) ? "bg-s3 text-white" : "text-white/70 hover:bg-s1 hover:text-white")}><n.icon size={18} className={active(n.href) ? "text-pinkish" : ""} />{n.t}</Link>)}</nav>
      </aside>
      <header className="glass sticky top-0 z-20 flex items-center gap-2 px-4 py-2 pt-[max(.5rem,env(safe-area-inset-top))] sm:px-6">
        <Link href="/" className="mr-auto text-sm font-bold tracking-tight lg:hidden">GTA VI <span className="bg-sun bg-clip-text text-transparent">Hub</span></Link>
        {!online && <span className="flex items-center gap-1.5 text-sm text-orange-300"><WifiOff size={15} />{L("Offline", "Offline", "Sin conexión")}</span>}
        <button type="button" onClick={() => setFind(true)} className="flex min-h-11 items-center gap-2 rounded-full bg-s2 px-4 text-sm text-dim hover:bg-s3 lg:flex-1 lg:max-w-md"><Search size={17} />{L("Pesquisar", "Search", "Buscar")}<kbd className="ml-auto hidden font-sans text-xs lg:block">Ctrl K</kbd></button>
        <Link href="/profile" aria-label={L("Perfil", "Profile", "Perfil")} className="grid size-11 place-items-center rounded-full bg-s2 hover:bg-s3 lg:ml-auto"><Settings size={18} /></Link>
      </header>
      <main id="main">{ix || ["/profile", "/login", "/more", "/sources"].includes(path) ? children : dataError ? <div className="grid place-items-center gap-4 px-6 py-24 text-center"><p>{L("Não foi possível carregar os dados. Verifica a ligação.", "Could not load the data. Check your connection.", "No se pudieron cargar los datos. Comprueba la conexión.")}</p><Button v="primary" onClick={() => void reloadData()}>{L("Tentar de novo", "Try again", "Reintentar")}</Button></div> : <div role="status" aria-label={L("A carregar", "Loading", "Cargando")} className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-9"><div className="h-9 w-48 rounded-xl bg-s1" /><div className="h-44 rounded-3xl bg-s1" /><div className="h-24 rounded-3xl bg-s1" /></div>}</main>
      <nav aria-label={L("Separadores", "Tabs", "Pestañas")} className="glass fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-white/8 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map((n) => { const on = n.href === "/more" ? !tabs.slice(0, 4).some((t) => active(t.href)) : active(n.href); return <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={cx("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[0.68rem] font-medium", on ? "text-pinkish" : "text-white/60")}><n.icon size={22} />{n.t}</Link>; })}
      </nav>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">{message && <div className="rise rounded-full bg-white px-5 py-3 text-sm font-semibold text-black shadow-xl">{message}</div>}</div>
      {find && <SearchSheet onClose={() => setFind(false)} />}
      <EntityHost />
    </div>
  );
}
export const Shell = ({ children }: { children: React.ReactNode }) => <AppProvider><Frame>{children}</Frame></AppProvider>;
