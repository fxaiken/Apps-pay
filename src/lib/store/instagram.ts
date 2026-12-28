/** Prefixo do pagamento das encomendas que se combinam pelo Instagram. */
export const IG = "ig:";

/** Aceita o link do perfil ou só o nome; devolve o link certo, ou vazio se não for um perfil. */
export function instagramProfile(value: string): string {
  const name = value.trim().replace(/^(https?:\/\/)?((www|m)\.)?instagram\.com\//i, "").replace(/^@/, "").split(/[/?#]/)[0];
  return /^[A-Za-z0-9._]{1,30}$/.test(name) ? `https://www.instagram.com/${name}/` : "";
}
