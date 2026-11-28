import type { Metadata } from "next";
import { SetupWizard } from "@/components/analyzer/setup";

export const metadata: Metadata = { title: "Configurar · Analisador de Perfis" };

export default function ConfigurarPage() {
  return (
    <main className="flex-1">
      <SetupWizard />
    </main>
  );
}
