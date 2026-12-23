/**
 * A TUA LOJA — é só este ficheiro que precisas de editar.
 * Preços e entregas em meticais inteiros (2000 = 2.000 MZN).
 * Imagens: põe os ficheiros em public/loja/ e escreve aqui "/loja/nome.png".
 */

export interface Product {
  /** Identificador usado no link: /checkout?item=<id> */
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  /** Só para artigos com tamanho. */
  sizes?: string[];
  soldOut?: boolean;
}

export interface ProductSection {
  title: string;
  products: Product[];
}

export const brand = {
  name: "NightRaid",
  /** Logótipo preto, para fundo branco. */
  logo: "/loja/logo-preto.svg",
  headline: "Nova coleção",
  description: "Loja online com entrega em todo o Moçambique.",
};

const SIZES = ["S", "M", "L", "XL", "XXL"];

/** Artigos de exemplo: troca nomes, preços e imagens pelos teus. */
export const sections: ProductSection[] = [
  {
    title: "T-shirts",
    products: [
      { id: "tshirt-01", name: "T-shirt NightRaid", description: "T-shirt preta · Black tee", price: 3000, image: "/loja/tshirt-preta.svg", sizes: SIZES },
      { id: "tshirt-02", name: "T-shirt NightRaid", description: "T-shirt branca · White tee", price: 3000, image: "/loja/tshirt-branca.svg", sizes: SIZES },
    ],
  },
  {
    title: "Bonés · Hats",
    products: [
      { id: "bone-01", name: "Boné NightRaid", description: "Boné branco · White cap", price: 2000, image: "/loja/bone-branco.svg" },
      { id: "bone-02", name: "Boné NightRaid", description: "Boné preto · Black cap", price: 2000, image: "/loja/bone-preto.svg", soldOut: true },
    ],
  },
];

/** Destinos de entrega e respetivo custo. */
export const destinations: { province: string; fee: number }[] = [
  { province: "Maputo Cidade", fee: 100 },
  { province: "Matola", fee: 300 },
  { province: "Maputo Província", fee: 500 },
  { province: "Cabo Delgado", fee: 500 },
  { province: "Gaza", fee: 500 },
  { province: "Inhambane", fee: 500 },
  { province: "Manica", fee: 500 },
  { province: "Nampula", fee: 500 },
  { province: "Niassa", fee: 500 },
  { province: "Sofala", fee: 500 },
  { province: "Tete", fee: 500 },
  { province: "Zambézia", fee: 500 },
];
