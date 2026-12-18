/** Uma faixa identificada (ou ainda "ID" — não lançada / desconhecida). */
export interface Track {
  artist: string;
  title: string;
  label?: string;
  /** true quando é um ID não lançado ("ID - ID", "unreleased"...). */
  unreleased?: boolean;
  links?: { spotify?: string; appleMusic?: string; songLink?: string };
}

/** Um candidato para um momento do set. A comunidade vota no correto. */
export interface Candidate {
  id: string;
  track: Track;
  votes: number;
  /** De onde veio: reconhecimento de áudio, descrição, comentário, usuário. */
  source: "audio" | "description" | "comment" | "user" | "mixcloud";
  author?: string;
  votedByMe?: boolean;
}

/** Um "slot" do tracklist: um tempo no set com seus candidatos. */
export interface Slot {
  id: string;
  /** Segundos desde o início do set. */
  at: number;
  candidates: Candidate[];
}

export interface DjSet {
  id: string;
  dj: string;
  title: string;
  /** Evento, clube ou festival. */
  venue?: string;
  date?: string;
  url?: string;
  platform?: "youtube" | "soundcloud" | "mixcloud" | "gravacao" | "manual";
  durationSec?: number;
  slots: Slot[];
  createdAt: number;
  /** Sets de exemplo que vêm com o app (fictícios). */
  demo?: boolean;
}

export interface CrateItem {
  id: string;
  track: Track;
  addedAt: number;
  /** Set de onde a faixa veio, se houver. */
  setId?: string;
  at?: number;
}

export interface Profile {
  points: number;
  following: string[];
}

export interface IdentifyResult {
  match: Track | null;
  demo?: boolean;
  provider?: string;
  /** Reconhecido no bucket próprio de IDs não lançados. */
  fromBucket?: boolean;
  error?: string;
}
