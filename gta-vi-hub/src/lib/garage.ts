import type { Entity, Index } from "./types.ts";
import type { OwnedCar, Player } from "./store.ts";

export function slots(p: Player, ix: Index) {
  const garages = (ix.byType.get("place") ?? []).filter((g) => g.cat === "garage" && p.garages[g.id]);
  const total = garages.reduce((s, g) => s + (g.d.slots ?? 0), 0);
  const stored = p.cars.filter((c) => c.registered && !c.personal).length;
  return { total, used: stored, free: total - stored, full: stored >= total };
}

export const collectionValue = (p: Player) => p.cars.reduce((s, c) => s + (c.value ?? 0), 0);
export const isUnique = (v: Entity | undefined) => v?.cat === "standout";

export type RegisterIssue = "no-slot" | "tracker-ch2" | "tracker-ch3" | "tracker-ch4" | "tracker-unknown" | "moses-no";
export type Tracker = "none" | "standard" | "advanced" | "unknown";
/** Causas documentadas para a opção Register estar indisponível. */
export function registerIssues(p: Player, ix: Index, tracker: Tracker, v?: Entity): RegisterIssue[] {
  const out: RegisterIssue[] = [];
  if (slots(p, ix).full) out.push("no-slot");
  if (tracker === "none" && p.chapter < 2) out.push("tracker-ch2");
  if (tracker === "none" && v?.d.moses === false && p.chapter < 3) out.push("moses-no");
  if (tracker === "standard" && p.chapter < 3) out.push("tracker-ch3");
  if (tracker === "advanced" && p.missions["dale-mamba"] !== "done" && p.chapter < 5) out.push("tracker-ch4");
  if (tracker === "unknown") out.push("tracker-unknown");
  return out;
}
export const carEntity = (c: OwnedCar, ix: Index) => ix.byId.get(c.vehicle);
