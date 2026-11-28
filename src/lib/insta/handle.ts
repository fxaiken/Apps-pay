/**
 * Extrai o @ de um perfil a partir do que a pessoa colar:
 * "@user", "user", "instagram.com/user", "https://www.instagram.com/user/?hl=pt-br".
 * Retorna { error } para links de post/reel ou textos inválidos.
 */
export function parseHandle(input: string): { username: string } | { error: string } {
  const raw = input.trim();
  if (!raw) return { username: "" };

  let candidate = raw;
  if (/instagram\.com|instagr\.am|^https?:\/\//i.test(raw)) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return { error: "Link inválido. Cole o link do perfil, por exemplo instagram.com/seuperfil." };
    }
    if (!/(^|\.)(instagram\.com|instagr\.am)$/i.test(url.hostname)) {
      return { error: "Por enquanto só links do Instagram são aceitos." };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (!parts.length) return { error: "O link não tem o nome do perfil." };
    if (["p", "reel", "reels", "tv", "stories", "explore"].includes(parts[0].toLowerCase())) {
      return { error: "Esse é o link de uma publicação. Cole o link do perfil (instagram.com/nome)." };
    }
    candidate = parts[0];
  }

  const username = candidate.replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return { error: `“${raw}” não parece um perfil válido.` };
  return { username };
}
