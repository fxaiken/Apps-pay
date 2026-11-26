"use client";

import dynamic from "next/dynamic";

// O app lê o histórico do localStorage, então só renderiza no navegador.
export const MagiAppClient = dynamic(() => import("./magi-app").then((m) => m.MagiApp), {
  ssr: false,
  loading: () => <div className="min-h-dvh bg-background" />,
});
