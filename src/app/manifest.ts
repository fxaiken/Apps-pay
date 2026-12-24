import type { MetadataRoute } from "next";
import { brand } from "@/lib/store/config";

export default function manifest(): MetadataRoute.Manifest {
  return { name: brand.mark, short_name: brand.name, description: brand.description.pt, start_url: "/", display: "standalone", background_color: "#060606", theme_color: "#060606", icons: [{ src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }] };
}
