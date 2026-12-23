export type Lang = "pt" | "en" | "es";
export type Text3 = { pt: string; en: string; es?: string };
export type Status = "official" | "gameplay" | "community" | "unconfirmed" | "outdated";
export type EntityType =
  | "mission" | "operation" | "place" | "vehicle" | "item" | "character"
  | "secret" | "trophy" | "checklist" | "activity" | "guide";

export interface Stats { strength?: number; speed?: number; accel?: number; road?: number; off?: number }

/** Campos específicos de cada tipo. Só existem quando há fonte. */
export interface EntityData {
  kind?: string; order?: number; task?: string; arc?: string; who?: "jason" | "lucia" | "both";
  giver?: string; start?: string; pre?: string[]; call?: boolean; minMoney?: number; missable?: boolean;
  reward?: Text3; noReward?: boolean; money?: [number, number | null] | null; cost?: number;
  objs?: string[]; objsPt?: string[]; yt?: string[]; solo?: boolean; together?: boolean;
  req?: Text3; unlocks?: Text3[]; choices?: Text3[]; pnr?: Text3; equip?: string[] | boolean; conflict?: Text3;
  after?: string; num?: number; gang?: string; code?: string;
  feature?: string; ultimate?: boolean; gtaplus?: boolean; price?: number; slots?: number;
  pays?: { narcotics: number; jewelry: number; bills: number }; who_?: string; place?: string; role?: string;
  cls?: string; real?: string; stats?: Stats; randy?: number; moses_pay?: number; access?: string[];
  standout?: string; base?: string; tracker?: "none"; trackerSpot?: "none"; moses?: boolean;
  register?: number; sell?: number | string; storage?: number; seats?: number; respawn?: boolean; questReward?: boolean;
  character?: string; from?: string; count?: number; couple?: boolean; mission?: string;
  cond?: string; condPt?: string; g?: number; target?: number; total?: number | null;
  rel?: number; earn?: boolean; kw?: string; link?: string;
}

export interface Entity {
  id: string; type: EntityType; name: string; st: Status; src: number[];
  cat?: string; ch?: number; region?: string; county?: string; tr?: { pt?: string; es?: string };
  note?: Text3; sp?: number; d: EntityData; date?: string;
  /** Posição exata definida na administração (0–1090, 0–1600). */
  xy?: [number, number]; img?: string[]; checked?: string; hidden?: boolean;
}
export interface Source { url: string; publisher: string; title: string; checked: string }
export interface Region { id: string; name: string; county: string; x: number; y: number; broad?: boolean }
export interface MapImage { url: string; credit: string }
export interface Dataset {
  version: string; generatedAt: string; gameVersion: string;
  sources: Source[]; entities: Entity[]; regions: Region[]; mapImage?: MapImage;
}
export interface Index { data: Dataset; byId: Map<string, Entity>; byType: Map<EntityType, Entity[]>; region: Map<string, Region> }
