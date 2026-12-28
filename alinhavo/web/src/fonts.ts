import "@fontsource-variable/archivo/wdth.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/anton/latin-ext-400.css";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/bebas-neue/latin-ext-400.css";
import "@fontsource/permanent-marker/latin-400.css";
import "@fontsource/unifrakturcook/latin-700.css";
import "@fontsource/monoton/latin-400.css";
import "@fontsource/monoton/latin-ext-400.css";
import "@fontsource/bungee-shade/latin-400.css";
import "@fontsource/bungee-shade/latin-ext-400.css";
import "@fontsource/rubik-glitch/latin-400.css";
import "@fontsource/rubik-glitch/latin-ext-400.css";
import "@fontsource/creepster/latin-400.css";
import "@fontsource/creepster/latin-ext-400.css";
import "@fontsource/pacifico/latin-400.css";
import "@fontsource/pacifico/latin-ext-400.css";
import "@fontsource/playfair-display/latin-900-italic.css";
import "@fontsource/playfair-display/latin-ext-900-italic.css";
import "@fontsource/space-mono/latin-700.css";
import "@fontsource/space-mono/latin-ext-700.css";
import "@fontsource/press-start-2p/latin-400.css";
import "@fontsource/press-start-2p/latin-ext-400.css";
import "@fontsource/rock-salt/latin-400.css";
import "@fontsource/abril-fatface/latin-400.css";
import "@fontsource/abril-fatface/latin-ext-400.css";
import "@fontsource/righteous/latin-400.css";
import "@fontsource/righteous/latin-ext-400.css";
import "@fontsource/black-ops-one/latin-400.css";
import "@fontsource/black-ops-one/latin-ext-400.css";
import "@fontsource/graduate/latin-400.css";
import "@fontsource/graduate/latin-ext-400.css";
import "@fontsource/metal-mania/latin-400.css";
import "@fontsource/metal-mania/latin-ext-400.css";
import "@fontsource/dela-gothic-one/latin-400.css";
import "@fontsource/dela-gothic-one/latin-ext-400.css";
import "@fontsource/rubik-wet-paint/latin-400.css";
import "@fontsource/rubik-wet-paint/latin-ext-400.css";
import "@fontsource/syncopate/latin-700.css";
import "@fontsource/syncopate/latin-ext-700.css";

/** nome -> prefixo da propriedade CSS `font` */
export const FONTS: Record<string, string> = {
  "Anton": "400", "Bebas Neue": "400", "Archivo Variable": "900", "Permanent Marker": "400", "UnifrakturCook": "700", "Metal Mania": "400",
  "Rubik Glitch": "400", "Rubik Wet Paint": "400", "Creepster": "400", "Pacifico": "400", "Playfair Display": "italic 900", "Abril Fatface": "400",
  "Righteous": "400", "Monoton": "400", "Bungee Shade": "400", "Black Ops One": "400", "Graduate": "400", "Dela Gothic One": "400",
  "Syncopate": "700", "Space Mono": "700", "Press Start 2P": "400", "Rock Salt": "400",
};
export const fontCss = (family: string, px: number) => `${FONTS[family] ?? "400"} ${px}px "${family}", sans-serif`;

const ready = new Set<string>();
export const fontReady = (family: string, text: string) => ready.has(family + "|" + text);
export async function loadFont(family: string, text = "Aa"): Promise<void> {
  await document.fonts.load(fontCss(family, 40), text || "A");
  ready.add(family + "|" + text);
}
