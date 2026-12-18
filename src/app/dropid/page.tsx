import type { Metadata, Viewport } from "next";
import { DropIdApp } from "@/components/dropid/app";

export const metadata: Metadata = {
  title: "DropID — IDs e tracklists de sets de DJ",
  description: "Identifique faixas tocando ao vivo, grave sets inteiros, importe tracklists do YouTube/Mixcloud e vote nos IDs.",
};

export const viewport: Viewport = { themeColor: "#0b0b0d" };

export default function DropIdPage() {
  return <DropIdApp />;
}
