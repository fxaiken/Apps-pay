import "server-only";
import type { MediaType, Post, Profile } from "./types";

/**
 * Integração com a Instagram Graph API (oficial, da Meta).
 *
 * Requer uma conta Instagram Profissional (Business ou Creator) ligada a uma Página do Facebook
 * e um app na Meta for Developers com as permissões `instagram_basic`,
 * `instagram_manage_insights` e `pages_read_engagement`.
 *
 * - Sua própria conta: dados completos.
 * - Outras contas: via Business Discovery (somente contas Business/Creator públicas).
 */

const GRAPH = "https://graph.facebook.com";
const VERSION = process.env.IG_GRAPH_VERSION ?? "v23.0";
const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count";
const PROFILE_FIELDS = "username,name,biography,followers_count,follows_count,media_count,profile_picture_url,website";

interface GraphMedia {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
}

interface GraphProfile {
  username: string;
  name?: string;
  biography?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  profile_picture_url?: string;
  website?: string;
  media?: { data: GraphMedia[]; paging?: { next?: string } };
}

export class GraphError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export function graphConfigured() {
  return Boolean(process.env.IG_ACCESS_TOKEN && process.env.IG_USER_ID);
}

async function call<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || body.error) throw new GraphError(body.error?.message ?? `Erro ${res.status} na Graph API`, res.status);
  return body;
}

function toPost(m: GraphMedia): Post {
  const mediaType: MediaType = m.media_product_type === "REELS" ? "REELS" : m.media_type;
  return {
    id: m.id,
    caption: m.caption ?? "",
    mediaType,
    mediaUrl: m.media_url ?? null,
    thumbnailUrl: m.thumbnail_url ?? m.media_url ?? null,
    permalink: m.permalink ?? null,
    timestamp: m.timestamp,
    likes: m.like_count ?? 0,
    comments: m.comments_count ?? 0,
  };
}

function toProfile(p: GraphProfile, posts: Post[]): Profile {
  return {
    username: p.username,
    name: p.name ?? p.username,
    biography: p.biography ?? "",
    followers: p.followers_count ?? 0,
    following: p.follows_count ?? 0,
    mediaCount: p.media_count ?? posts.length,
    profilePictureUrl: p.profile_picture_url ?? null,
    website: p.website ?? null,
    posts,
    source: "instagram",
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchOwnProfile(maxPosts = 100): Promise<Profile> {
  const token = process.env.IG_ACCESS_TOKEN!;
  const id = process.env.IG_USER_ID!;
  const qs = (fields: string) => `fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;
  const profile = await call<GraphProfile>(`${GRAPH}/${VERSION}/${id}?${qs(PROFILE_FIELDS)}`);

  const posts: Post[] = [];
  let next: string | undefined = `${GRAPH}/${VERSION}/${id}/media?limit=50&${qs(MEDIA_FIELDS)}`;
  while (next && posts.length < maxPosts) {
    const page: { data: GraphMedia[]; paging?: { next?: string } } = await call(next);
    posts.push(...page.data.map(toPost));
    next = page.paging?.next;
  }
  return toProfile(profile, posts.slice(0, maxPosts));
}

export async function fetchOtherProfile(username: string): Promise<Profile> {
  const token = process.env.IG_ACCESS_TOKEN!;
  const id = process.env.IG_USER_ID!;
  const safe = username.replace(/[^a-zA-Z0-9._]/g, "");
  const fields = `business_discovery.username(${safe}){${PROFILE_FIELDS},media.limit(50){${MEDIA_FIELDS}}}`;
  const res = await call<{ business_discovery: GraphProfile }>(
    `${GRAPH}/${VERSION}/${id}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`,
  );
  const p = res.business_discovery;
  return toProfile(p, (p.media?.data ?? []).map(toPost));
}

export async function fetchOwnUsername(): Promise<string> {
  const token = process.env.IG_ACCESS_TOKEN!;
  const id = process.env.IG_USER_ID!;
  const res = await call<{ username: string }>(`${GRAPH}/${VERSION}/${id}?fields=username&access_token=${encodeURIComponent(token)}`);
  return res.username;
}
