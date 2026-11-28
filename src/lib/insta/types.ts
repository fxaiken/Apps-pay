export type MediaType = "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" | "REELS";

export interface Post {
  id: string;
  caption: string;
  mediaType: MediaType;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string; // ISO 8601
  likes: number;
  comments: number;
  /** Disponível apenas para a própria conta (Graph API insights). */
  views?: number;
}

export interface Profile {
  username: string;
  name: string;
  biography: string;
  followers: number;
  following: number;
  mediaCount: number;
  profilePictureUrl: string | null;
  website: string | null;
  posts: Post[];
  source: "instagram" | "demo" | "import";
  fetchedAt: string;
}

export interface FormatStats {
  mediaType: MediaType;
  count: number;
  avgEngagement: number;
  avgEngagementRate: number;
}

export interface HashtagStats {
  tag: string;
  uses: number;
  avgEngagement: number;
  liftVsAverage: number; // 1.2 = 20% acima da média
}

export interface Recommendation {
  title: string;
  detail: string;
  impact: "alto" | "médio" | "baixo";
}

export interface Analysis {
  totalPosts: number;
  avgLikes: number;
  avgComments: number;
  avgEngagement: number;
  /** (curtidas + comentários) / seguidores, em % */
  engagementRate: number;
  commentToLikeRatio: number;
  postsPerWeek: number;
  daysSinceLastPost: number | null;
  /** 7 (dom..sáb) x 24 horas: engajamento médio por slot (0 = sem dados) */
  heatmap: number[][];
  bestSlots: { weekday: number; hour: number; avgEngagement: number }[];
  byFormat: FormatStats[];
  hashtags: HashtagStats[];
  captionLength: { bucket: string; count: number; avgEngagement: number }[];
  topPosts: Post[];
  worstPosts: Post[];
  trend: { week: string; posts: number; avgEngagement: number }[];
  recommendations: Recommendation[];
  healthScore: number; // 0..100
}
