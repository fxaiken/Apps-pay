import type { Entity, Index } from "./types.ts";
import type { Player } from "./store.ts";

export type MissionState = "blocked" | "available" | "progress" | "done" | "missed";

const storyKind = (e: Entity) => e.d.kind === "main" || e.d.kind === "task";

/** Missões da história de capítulos anteriores contam como feitas: não se avança de capítulo sem elas. */
export function isDone(e: Entity, p: Player): boolean {
  return p.missions[e.id] === "done" || (storyKind(e) && !!e.ch && e.ch < p.chapter && !p.missions[e.id]);
}

export function blockers(e: Entity, p: Player, ix: Index): string[] {
  return (e.d.pre ?? []).filter((id) => {
    const m = ix.byId.get(id);
    return m ? !isDone(m, p) : false;
  });
}

export function missionState(e: Entity, p: Player, ix: Index): MissionState {
  if (isDone(e, p)) return "done";
  if (e.d.missable && e.ch && e.ch < p.chapter) return "missed";
  if (p.missions[e.id] === "progress") return "progress";
  if (e.ch && e.ch > p.chapter) return "blocked";
  if (blockers(e, p, ix).length) return "blocked";
  if (e.d.minMoney && p.balance < e.d.minMoney) return "blocked";
  return "available";
}

const byOrder = (a: Entity, b: Entity) => (a.d.order ?? 0) - (b.d.order ?? 0);
export const missionsSorted = (ix: Index) => [...(ix.byType.get("mission") ?? [])].sort(byOrder);

export function nextMission(p: Player, ix: Index): Entity | undefined {
  const open = missionsSorted(ix).filter((m) => ["available", "progress"].includes(missionState(m, p, ix)));
  const story = open.filter((m) => storyKind(m) && m.ch === p.chapter);
  return story.find((m) => p.missions[m.id] === "progress") ?? story.find((m) => m.d.kind === "main") ?? story[0] ?? open[0];
}

/** Último capítulo aberto por uma missão concluída, ou undefined se não mudar. */
export function chapterAfter(id: string, p: Player, ix: Index): number | undefined {
  const main = missionsSorted(ix).filter((m) => m.d.kind === "main" && m.ch === p.chapter);
  return main.at(-1)?.id === id && p.chapter < 5 ? p.chapter + 1 : undefined;
}

export function unlockedByStory(after: string | undefined, p: Player, ix: Index): boolean {
  if (!after) return true;
  const m = ix.byId.get(after);
  return !m || isDone(m, p);
}

/** undefined quando nenhuma fonte indica o capítulo. */
export function vehicleChapter(v: Entity): number | undefined {
  if (v.ch) return v.ch;
  if (v.d.access?.some((a) => a === "keycloner" || a === "cutoff")) return 3;
  if (v.d.tracker === "none") return v.d.moses === false ? 3 : 2;
  return undefined;
}

export type Availability = "yes" | "no" | "unknown";
export function available(e: Entity, p: Player, ix: Index): Availability {
  if (e.type === "mission") return missionState(e, p, ix) === "blocked" ? "no" : "yes";
  const ch = e.type === "vehicle" ? vehicleChapter(e) : e.ch;
  if (ch && ch > p.chapter) return "no";
  if (!unlockedByStory(e.d.after, p, ix)) return "no";
  return ch || e.d.after ? "yes" : "unknown";
}

export const hiddenBySpoiler = (e: Entity, p: Player) => !!e.sp && !p.spoilers && p.missions[e.id] !== "done";

export interface Completion { done: number; total: number; pct: number }
/** Progresso real face à lista de 100% do jogo; cada linha pesa o mesmo. É uma medida da app. */
export function completion(p: Player, ix: Index): Completion {
  const rows = ix.byType.get("checklist") ?? [];
  let sum = 0;
  for (const r of rows) sum += Math.min(1, checklistValue(r, p, ix) / (r.d.target ?? 1));
  return { done: Math.round(sum * 10) / 10, total: rows.length, pct: rows.length ? Math.floor((sum / rows.length) * 100) : 0 };
}

export function checklistValue(r: Entity, p: Player, ix: Index): number {
  const manual = p.counts[r.id] ?? 0;
  const count = (cat: string) => (ix.byType.get("operation") ?? []).filter((o) => o.cat === cat && p.found[o.id]).length;
  const auto: Record<string, () => number> = {
    "check-story": () => { const m = missionsSorted(ix).filter((x) => x.d.kind === "main"); return m.length ? m.filter((x) => isDone(x, p)).length / m.length : 0; },
    "check-gang": () => count("gang"), "check-vaults": () => count("vault"), "check-banks": () => count("bank") + count("vault"), "check-payday": () => count("payday"),
    "check-smash": () => count("jewelry") + count("pawn"),
    "check-meditation": () => (ix.byType.get("secret") ?? []).filter((s) => s.cat === "meditation" && p.found[s.id]).length,
    "check-weapons": () => (ix.byType.get("item") ?? []).filter((s) => s.cat === "weapon" && p.items[s.id]).length,
  };
  return Math.max(manual, auto[r.id]?.() ?? 0);
}
