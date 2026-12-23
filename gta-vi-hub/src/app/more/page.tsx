"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useApp } from "@/components/app-context";
import { useNav } from "@/components/shell";
import { Page } from "@/components/ui";
export default function More() {
  const { L } = useApp(); const nav = useNav().filter((n) => !["/", "/map", "/assistant", "/missions"].includes(n.href));
  return <Page title={L("Mais", "More", "Más")}><ul className="overflow-hidden rounded-2xl bg-s1">{nav.map((n) => <li key={n.href} className="border-b border-white/8 last:border-0"><Link href={n.href} className="flex min-h-14 items-center gap-4 px-4 font-medium hover:bg-s2"><n.icon size={21} className="text-pinkish" /><span className="flex-1">{n.t}</span><ChevronRight size={18} className="text-dim" /></Link></li>)}</ul></Page>;
}
