import type { Metadata } from "next";
import { SumicoGame } from "@/components/sumico/sumico-game";

export const metadata: Metadata = {
  title: "Sumiço: Caça na Cidade",
  description: "Jogo de esconde-esconde: foge dos caçadores, engana o radar e sobrevive à zona que encolhe. Sozinho ou com amigos.",
};

export default async function SumicoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { sala } = await searchParams;
  const room = typeof sala === "string" && /^[a-zA-Z]{4}$/.test(sala) ? sala.toUpperCase() : undefined;
  return (
    <main className="flex-1">
      <SumicoGame initialRoom={room} />
    </main>
  );
}
