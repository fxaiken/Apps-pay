import type { Metadata } from "next";
import { archivo } from "@/components/site/fonts";
import "./admin.css";

export const metadata: Metadata = { title: "Painel NIGHTRAID", robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={`adm ${archivo.variable}`}>{children}</div>;
}
