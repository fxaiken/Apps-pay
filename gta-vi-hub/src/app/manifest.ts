import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "GTA VI Intelligence Hub", short_name: "VI Hub", lang: "pt-PT", start_url: "/", scope: "/", display: "standalone",
    description: "Companheiro independente para a história de GTA VI. Projeto de fãs.", background_color: "#050408", theme_color: "#050408",
    icons: [{ src: "/icons/192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "Mapa", url: "/map" }, { name: "Assistente", url: "/assistant" }, { name: "O que fazer agora", url: "/plan" }],
  };
}
