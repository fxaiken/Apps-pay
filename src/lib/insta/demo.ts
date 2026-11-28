import type { MediaType, Post, Profile } from "./types";

/** PRNG determinístico (mulberry32) para que o mesmo @ gere sempre os mesmos dados. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

const TOPICS = [
  { words: ["receita", "rápida", "jantar", "saudável"], tags: ["receitas", "comidasaudavel", "fit", "cozinha"] },
  { words: ["dica", "produtividade", "rotina", "manhã"], tags: ["produtividade", "rotina", "dicas", "foco"] },
  { words: ["bastidores", "projeto", "equipe", "processo"], tags: ["bastidores", "empreendedorismo", "negocios"] },
  { words: ["tutorial", "passo a passo", "aprenda", "fácil"], tags: ["tutorial", "aprenda", "diy", "dicas"] },
  { words: ["viagem", "lugar", "roteiro", "fim de semana"], tags: ["viagem", "turismo", "brasil", "roteiro"] },
  { words: ["meme", "humor", "quem nunca", "verdade"], tags: ["humor", "memes", "engracado"] },
];

const FORMATS: MediaType[] = ["IMAGE", "CAROUSEL_ALBUM", "REELS", "REELS", "CAROUSEL_ALBUM", "IMAGE", "VIDEO"];
const FORMAT_BOOST: Record<MediaType, number> = { IMAGE: 0.8, VIDEO: 1.0, CAROUSEL_ALBUM: 1.25, REELS: 1.6 };

export function demoProfile(username: string): Profile {
  const clean = username.replace(/^@/, "").toLowerCase() || "perfil_demo";
  const r = rng(hash(clean));
  const followers = Math.round(2_000 + r() * 180_000);
  const baseRate = 0.01 + r() * 0.05;
  const favoriteHour = 11 + Math.floor(r() * 10);
  const now = Date.now();
  const posts: Post[] = [];
  let t = now - Math.floor(r() * 3) * 86_400_000;

  for (let i = 0; i < 60; i++) {
    const topic = TOPICS[Math.floor(r() * TOPICS.length)];
    const mediaType = FORMATS[Math.floor(r() * FORMATS.length)];
    const date = new Date(t);
    const hour = Math.min(23, Math.max(6, Math.round(favoriteHour + (r() - 0.5) * 12)));
    date.setHours(hour, Math.floor(r() * 60), 0, 0);

    const hourBoost = 1 - Math.min(Math.abs(hour - favoriteHour), 8) * 0.06;
    const dayBoost = [0.9, 1.05, 1.1, 1.0, 1.1, 0.85, 0.8][date.getDay()];
    const tagCount = Math.floor(r() * 12);
    const tags = [...topic.tags, "brasil", "instadaily", "viral", "explore"]
      .sort(() => r() - 0.5)
      .slice(0, tagCount);
    const tagBoost = tagCount > 0 && tagCount <= 5 ? 1.1 : tagCount > 9 ? 0.85 : 1;
    const longCaption = r() > 0.5;
    const captionBody = longCaption
      ? `${topic.words[0]} ${topic.words[1]}: o que ninguém te conta sobre ${topic.words[2]}. Salva esse post e manda para quem precisa! Você já tentou ${topic.words[3]}? Conta nos comentários 👇`
      : `${topic.words[0]} ${topic.words[2]} ✨`;
    const caption = `${captionBody}${tags.length ? "\n\n" + tags.map((x) => "#" + x).join(" ") : ""}`;

    const engagement =
      followers * baseRate * FORMAT_BOOST[mediaType] * hourBoost * dayBoost * tagBoost * (longCaption ? 1.15 : 1) * (0.5 + r());
    const likes = Math.max(3, Math.round(engagement * 0.94));
    const comments = Math.max(0, Math.round(engagement * (longCaption ? 0.07 : 0.03)));
    const seed = hash(clean + i);

    posts.push({
      id: `${clean}_${i}`,
      caption,
      mediaType,
      mediaUrl: `https://picsum.photos/seed/${seed}/1080/1080`,
      thumbnailUrl: `https://picsum.photos/seed/${seed}/400/400`,
      permalink: null,
      timestamp: date.toISOString(),
      likes,
      comments,
      views: mediaType === "REELS" || mediaType === "VIDEO" ? Math.round(likes * (8 + r() * 20)) : undefined,
    });
    t -= Math.round((0.6 + r() * 4) * 86_400_000);
  }

  return {
    username: clean,
    name: clean.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    biography: "Perfil de demonstração — dados simulados. Configure a API do Instagram para dados reais.",
    followers,
    following: Math.round(200 + r() * 1500),
    mediaCount: 60 + Math.floor(r() * 900),
    profilePictureUrl: `https://picsum.photos/seed/${hash(clean)}/200/200`,
    website: null,
    posts,
    source: "demo",
    fetchedAt: new Date().toISOString(),
  };
}
