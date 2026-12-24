import localFont from "next/font/local";
import { Archivo } from "next/font/google";

/** Letra no estilo do logótipo. Só tem maiúsculas; gerada por scripts/build-nightraid-font.py. */
export const bone = localFont({ src: "../../fonts/nightraid.woff2", weight: "400", display: "swap", variable: "--font-bone" });

export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
