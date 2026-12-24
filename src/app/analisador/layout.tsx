import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analisador de Perfis",
  description: "Analise perfis do Instagram, descubra como aumentar o alcance, baixe publicações e gere ideias com IA",
  robots: { index: false },
};

export default function AnalyzerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
