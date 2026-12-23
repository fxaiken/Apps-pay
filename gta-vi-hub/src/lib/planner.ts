import type { Entity, Index } from "./types.ts";
import type { PlanTask, Player } from "./store.ts";
import { available, checklistValue, missionState, missionsSorted } from "./progress.ts";
import { earners } from "./finance.ts";

export const GOALS = ["story", "money", "rare", "couple", "explore", "gear", "full"] as const;
export type GoalId = (typeof GOALS)[number];

/** Blocos de tempo da app. Não são duração do jogo: não há dados verificados. */
export const BLOCK: Record<string, number> = { mission: 25, operation: 20, vehicle: 15, secret: 15, activity: 10, item: 15, checklist: 20, place: 10 };
export const minutesFor = (e: Entity, p: Player) => (p.times[e.id] ? Math.max(1, Math.round(p.times[e.id] / 60000)) : (BLOCK[e.type] ?? 15));

export function candidates(goal: GoalId, p: Player, ix: Index): Entity[] {
  const get = (t: Entity["type"]) => (ix.byType.get(t) ?? []).filter((e) => !e.hidden);
  const open = missionsSorted(ix).filter((m) => ["available", "progress"].includes(missionState(m, p, ix)));
  const story = open.filter((m) => m.d.kind === "main" || m.d.kind === "task");
  const side = open.filter((m) => m.d.kind === "optional" || m.d.kind === "stranger");
  const couple = get("activity").filter((a) => a.cat === "couple" && available(a, p, ix) === "yes");
  const secrets = get("secret").filter((s) => !p.found[s.id] && available(s, p, ix) !== "no");
  const cars = get("vehicle").filter((v) => v.cat === "standout" && v.d.tracker === "none" && !p.cars.some((c) => c.vehicle === v.id) && available(v, p, ix) === "yes");
  switch (goal) {
    case "story": return [...storyChain(p, ix), ...side];
    case "money": return earners(p, ix).map((x) => x.e);
    case "rare": return [...cars.sort((a, b) => (b.d.stats?.speed ?? 0) - (a.d.stats?.speed ?? 0)), ...get("vehicle").filter((v) => p.wish[v.id])];
    case "couple": return [...couple, ...secrets.filter((s) => s.d.couple)];
    case "explore": return [...secrets, ...get("item").filter((i) => i.cat === "watch" && i.note && !p.items[i.id])];
    case "gear": {
      const gear = get("item").filter((i) => i.cat === "gear" && !p.items[i.id]).map((i) => ix.byId.get(i.d.from ?? "")).filter((m): m is Entity => !!m && ["available", "progress"].includes(missionState(m, p, ix)));
      const unlock = open.filter((m) => m.d.unlocks?.length);
      return [...new Set([...gear, ...unlock, ...story])];
    }
    case "full": return [...story.slice(0, 1), ...side.slice(0, 2), ...get("operation").filter((o) => !p.found[o.id] && available(o, p, ix) === "yes").slice(0, 3), ...secrets.slice(0, 3), ...get("checklist").filter((c) => checklistValue(c, p, ix) < (c.d.target ?? 1) && (c.ch ?? 1) <= p.chapter), ...side.slice(2)];
  }
}

/** Sequência da história: assume que cada missão feita abre a seguinte. */
export function storyChain(p: Player, ix: Index): Entity[] {
  const sim: Player = { ...p, missions: { ...p.missions } };
  const out: Entity[] = [];
  const pool = missionsSorted(ix).filter((m) => m.ch === p.chapter && (m.d.kind === "main" || m.d.kind === "task"));
  for (let i = 0; i < 12; i++) {
    const n = pool.find((m) => !out.includes(m) && ["available", "progress"].includes(missionState(m, sim, ix)));
    if (!n) break;
    out.push(n);
    sim.missions[n.id] = "done";
  }
  return out;
}

export function makePlan(goal: GoalId, minutes: number, p: Player, ix: Index, skip: string[] = []): PlanTask[] {
  const out: PlanTask[] = [];
  let left = minutes;
  for (const e of candidates(goal, p, ix)) {
    if (skip.includes(e.id) || out.some((t) => t.ref === e.id)) continue;
    const min = minutesFor(e, p);
    if (min > left) { if (out.length) continue; if (min > left * 2) continue; }
    out.push({ id: e.id, ref: e.id, min });
    left -= min;
    if (left < 10 || out.length >= 8) break;
  }
  return out;
}
