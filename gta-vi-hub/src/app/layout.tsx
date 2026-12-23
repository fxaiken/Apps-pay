import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "GTA VI Intelligence Hub",
  description: "Companheiro independente para a história de GTA VI: missões, mapa, veículos, finanças e assistente. Projeto de fãs, sem ligação à Rockstar Games.",
  appleWebApp: { capable: true, title: "VI Hub", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/192.png", apple: "/icons/180.png" },
};
export const viewport: Viewport = { themeColor: "#050408", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt"><body className="font-sans antialiased"><Shell>{children}</Shell></body></html>;
}
