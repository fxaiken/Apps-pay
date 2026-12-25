import type { Benefit, Bi, Collection, Episode, Kinds, Product, Settings, Zone } from "./types";

const bi = (pt: string, en: string): Bi => ({ pt, en });
const none = bi("", "");

const SIZES = ["S", "M", "L", "XL", "XXL"];
const FILES = "/products/paradise-quarter-zip";

const productBase = {
  compareAt: null, sizes: [], sizeChart: [], fabric: none, fit: none, care: none, pairs: [], releasedAt: "", membersOnly: false,
} satisfies Partial<Product>;

/**
 * Artigos que já existiam na loja. Os `sku` são os identificadores antigos,
 * para que os links partilhados (/checkout?item=tshirt-01) continuem a funcionar.
 */
const products: Product[] = [
  {
    ...productBase,
    id: "paradise-quarter-zip",
    name: "PARADISE QUARTER-ZIP™",
    type: "top",
    collection: "paradise",
    // Vem da loja Shopify, onde ainda não tem tamanhos nem preço em meticais.
    status: "soon",
    price: null,
    description: bi(
      "Um símbolo de elegância, de poder e de tudo o que fica por dizer.\n\nPor trás de cada imagem perfeita há uma história que o mundo nunca vai conhecer.\n\nParadise Has a Dark Side™\n\nNot All Champions Are Heroes.",
      "A symbol of elegance, power, and everything left unspoken.\n\nBehind every perfect image, there’s a story the world will never know.\n\nParadise Has a Dark Side™\n\nNot All Champions Are Heroes.",
    ),
    variants: [
      {
        sku: "paradise-qz-white", name: bi("Branco", "White"), hex: "#f2f0ea", soldOut: false, video: "",
        images: [
          { src: `${FILES}-white-front.webp`, view: "front", alt: bi("Paradise Quarter-Zip branco, frente", "Paradise Quarter-Zip in white, front") },
          { src: `${FILES}-white-back.webp`, view: "back", alt: bi("Paradise Quarter-Zip branco, costas", "Paradise Quarter-Zip in white, back") },
        ],
      },
      {
        sku: "paradise-qz-black", name: bi("Preto", "Black"), hex: "#111111", soldOut: false, video: "",
        images: [
          { src: `${FILES}-black-front.webp`, view: "front", alt: bi("Paradise Quarter-Zip preto, frente", "Paradise Quarter-Zip in black, front") },
          { src: `${FILES}-black-back.webp`, view: "back", alt: bi("Paradise Quarter-Zip preto, costas", "Paradise Quarter-Zip in black, back") },
        ],
      },
    ],
  },
  {
    ...productBase,
    id: "t-shirt-nightraid",
    name: "T-shirt NightRaid",
    type: "tshirt",
    collection: "",
    status: "live",
    price: 3000,
    description: none,
    sizes: SIZES,
    pairs: ["bone-nightraid"],
    variants: [
      { sku: "tshirt-01", name: bi("Preto", "Black"), hex: "#1c1c1c", soldOut: false, video: "", images: [{ src: "/loja/tshirt-preta.svg", view: "front", alt: bi("T-shirt preta", "Black tee") }] },
      { sku: "tshirt-02", name: bi("Branco", "White"), hex: "#ffffff", soldOut: false, video: "", images: [{ src: "/loja/tshirt-branca.svg", view: "front", alt: bi("T-shirt branca", "White tee") }] },
    ],
  },
  {
    ...productBase,
    id: "bone-nightraid",
    name: "Boné NightRaid",
    type: "cap",
    collection: "",
    status: "live",
    price: 2000,
    description: none,
    pairs: ["t-shirt-nightraid"],
    variants: [
      { sku: "bone-01", name: bi("Branco", "White"), hex: "#ffffff", soldOut: false, video: "", images: [{ src: "/loja/bone-branco.svg", view: "front", alt: bi("Boné branco", "White cap") }] },
      { sku: "bone-02", name: bi("Preto", "Black"), hex: "#1c1c1c", soldOut: true, video: "", images: [{ src: "/loja/bone-preto.svg", view: "front", alt: bi("Boné preto", "Black cap") }] },
    ],
  },
];

const collectionBase = { cover: "", video: "", gallery: [], season: "" };

const collections: Collection[] = [
  {
    ...collectionBase,
    id: "after-hours", name: "AFTER HOURS", season: "01", art: "afterhours", status: "soon",
    bg: "#24083a", fg: "#fff0dc", accent: "#ef3340", accent2: "#ff8f45", video: "/brand/after-hours/after-hours.mp4",
    tagline: bi("A cidade fecha. Nós não.", "The city closes. We don’t."),
    story: bi(
      "Há uma hora em que a rua muda de dono. As lojas baixam a grade, sobra uma janela acesa aqui, outra ali, e quem ficou reconhece-se sem precisar de falar.\n\nAFTER HOURS é a roupa dessa hora: a que se veste para sair e com a que se volta quando já é dia.",
      "There’s an hour when the street changes hands. Shutters come down, a window stays lit here, another there, and whoever is still out recognises each other without a word.\n\nAFTER HOURS is made for that hour: what you put on to go out, and what you come home in once it’s light.",
    ),
  },
  {
    ...collectionBase,
    id: "bunny-club", name: "BUNNY CLUB", art: "bunny", status: "soon",
    bg: "#0d3b2c", fg: "#f3ead6", accent: "#f3ead6", accent2: "#d9412b",
    tagline: bi("Não há lista. Ou estás dentro, ou não estás.", "There’s no list. You’re in or you’re not."),
    story: bi(
      "Um clube sem morada, sem porteiro e sem código de vestuário escrito. As regras são poucas: chega tarde, trata bem quem chegou contigo, não expliques a piada.\n\nBUNNY CLUB é o cartão de sócio.",
      "A club with no address, no doorman and no written dress code. The rules are few: arrive late, look after whoever you came with, never explain the joke.\n\nBUNNY CLUB is the membership card.",
    ),
  },
  {
    ...collectionBase,
    id: "world-champion", name: "WORLD CHAMPION", art: "champion", status: "soon",
    bg: "#f1f1ee", fg: "#0b0b0b", accent: "#ff3d00", accent2: "#0b0b0b",
    tagline: bi("O segundo lugar também corre. Ninguém lhe pergunta como foi.", "Second place races too. Nobody asks how it went."),
    story: bi(
      "Uma volta perfeita é feita de travagens que ninguém viu. O pódio dura três minutos; o resto do ano é repetição.\n\nWORLD CHAMPION pega na linguagem das pistas, nos números, nas faixas e nas tabelas de tempos, e leva-a para a rua.",
      "A perfect lap is built from braking points nobody saw. The podium lasts three minutes; the rest of the year is repetition.\n\nWORLD CHAMPION takes the language of the track, its numbers, stripes and timing sheets, out onto the street.",
    ),
  },
  {
    ...collectionBase,
    id: "girls", name: "GIRLS", art: "girls", status: "soon",
    bg: "#e8c9cc", fg: "#1a0d10", accent: "#a30f2d", accent2: "#1a0d10",
    tagline: bi("Não foi feito para agradar.", "Not made to please."),
    story: bi(
      "GIRLS não é a versão pequena de outra coisa. Tem as suas proporções, o seu humor e a sua hora de sair de casa.",
      "GIRLS isn’t the small version of something else. It has its own proportions, its own sense of humour and its own time to leave the house.",
    ),
  },
  {
    ...collectionBase,
    id: "girls-bunny-club", name: "GIRLS BUNNY CLUB", art: "girlsbunny", status: "soon",
    bg: "#4b0f20", fg: "#f4d3d6", accent: "#f4d3d6", accent2: "#e8c9cc",
    tagline: bi("A mesa do canto está ocupada.", "The corner table is taken."),
    story: bi(
      "O mesmo clube, outra mesa. É a que se ouve rir do outro lado da sala e a última a pedir a conta.",
      "Same club, different table. It’s the one you hear laughing across the room, and the last to ask for the bill.",
    ),
  },
  {
    ...collectionBase,
    id: "paradise", name: "PARADISE", art: "paradise", status: "live",
    bg: "#e7dfcd", fg: "#14120e", accent: "#b8410b", accent2: "#1f5268",
    cover: "",
    tagline: bi("Paradise Has a Dark Side™", "Paradise Has a Dark Side™"),
    story: bi(
      "Uma varanda sobre a água, uma mesa por levantar, alguém que não quis aparecer na fotografia. As férias dos outros vistas de longe, com o flash de uma câmara de bolso.\n\nPor trás de cada imagem perfeita há uma história que o mundo nunca vai conhecer.",
      "A balcony over the water, a table nobody cleared, someone who didn’t want to be in the picture. Other people’s holidays seen from far away, through the flash of a pocket camera.\n\nBehind every perfect image, there’s a story the world will never know.",
    ),
  },
  {
    ...collectionBase,
    id: "special-episodes", name: "SPECIAL EPISODES", art: "special", status: "soon",
    bg: "#d8d6d0", fg: "#0a0a0a", accent: "#0a0a0a", accent2: "#6d6b66",
    tagline: bi("Sem aviso.", "No warning."),
    story: bi(
      "Os lançamentos que não estavam no guião. Não têm temporada, não têm data e raramente se repetem.",
      "The releases that weren’t in the script. No season, no date, and they rarely come back.",
    ),
  },
];

const episodeBase = {
  date: "", membersAt: "", products: [], hideProducts: true, secret: false, cover: "", trailer: "", description: none,
} satisfies Partial<Episode>;

const episodes: Episode[] = [
  {
    ...episodeBase,
    id: "paradise-quarter-zip", collection: "paradise", kind: "episode", number: "01", status: "soon",
    title: bi("The Quarter-Zip", "The Quarter-Zip"),
    description: bi("A primeira peça de PARADISE, em branco e em preto.", "The first PARADISE piece, in white and in black."),
    products: ["paradise-quarter-zip"], hideProducts: false,
  },
  { ...episodeBase, id: "after-hours-01", collection: "after-hours", kind: "episode", number: "01", status: "soon", trailer: "/brand/after-hours/episode-1.mp4", title: bi("First Release", "First Release") },
  { ...episodeBase, id: "after-hours-02", collection: "after-hours", kind: "episode", number: "02", status: "soon", title: bi("Second Release", "Second Release") },
  { ...episodeBase, id: "after-hours-03", collection: "after-hours", kind: "episode", number: "03", status: "soon", title: bi("Third Release", "Third Release") },
  { ...episodeBase, id: "after-hours-special", collection: "after-hours", kind: "special", number: "", status: "soon", title: bi("Surprise Drop", "Surprise Drop") },
];

/** Destinos e custos que a loja já praticava. */
const FEES: [string, number][] = [
  ["Maputo Cidade", 100], ["Matola", 300], ["Maputo Província", 500], ["Cabo Delgado", 500], ["Gaza", 500], ["Inhambane", 500],
  ["Manica", 500], ["Nampula", 500], ["Niassa", 500], ["Sofala", 500], ["Tete", 500], ["Zambézia", 500],
];
const slug = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const zones: Zone[] = FEES.map(([region, fee]) => ({ id: `mz-${slug(region)}`, country: "MZ", region, fee, eta: none, taxNote: none, active: true }));

const benefits: Benefit[] = [
  { id: "acesso-antecipado", active: true, title: bi("Acesso antecipado", "Early access"), text: bi("Quando um episódio abre primeiro para membros, compras antes de toda a gente.", "When an episode opens to members first, you shop before everyone else.") },
  { id: "episodios-secretos", active: true, title: bi("Episódios secretos", "Secret episodes"), text: bi("Alguns lançamentos só aparecem com a sessão iniciada.", "Some releases only show up when you’re signed in.") },
  { id: "conteudos", active: true, title: bi("Conteúdos reservados", "Members’ stories"), text: bi("Histórias de NIGHTRAID WORLD que não são públicas.", "NIGHTRAID WORLD stories that aren’t public.") },
  { id: "eventos", active: false, title: bi("Convites para eventos", "Event invitations"), text: none },
  { id: "recompensas", active: false, title: bi("Recompensas", "Rewards"), text: none },
];

const settings: Settings = {
  id: "main", heroEpisode: "paradise-quarter-zip", nextEpisode: "after-hours-01", intro: true,
  languages: ["pt", "en"], currencies: ["MZN", "EUR", "USD"],
  supportEmail: "", whatsapp: "", instagram: "", tiktok: "", spotify: "", youtube: "",
  blackout: false, blackoutEndsAt: "", blackoutText: bi("Algo está a chegar.", "Something is coming."), blackoutEpisode: "",
};

/** Conteúdo com que uma base de dados nova arranca. Depois disso manda o painel. */
export const seed: { [K in keyof Kinds]: Kinds[K][] } = {
  product: products, collection: collections, episode: episodes, article: [], landing: [], banner: [], promo: [], zone: zones, benefit: benefits, settings: [settings],
};
