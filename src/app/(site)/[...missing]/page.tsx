import { notFound } from "next/navigation";

/** Endereços desconhecidos mostram a página 404 da loja, com menu e rodapé. */
export default function MissingPage() {
  notFound();
}
