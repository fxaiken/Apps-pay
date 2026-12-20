import type { Metadata } from "next";
import { SumicoGame } from "@/components/sumico/sumico-game";

export const metadata: Metadata = {
  title: "Sumiço: Caça na Cidade",
  description: "Jogo de esconde-esconde: foge dos caçadores, engana o radar e sobrevive à zona que encolhe.",
};

export default function SumicoPage() {
  return (
    <main className="flex-1">
      <SumicoGame />
    </main>
  );
}
