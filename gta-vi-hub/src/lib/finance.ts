import type { Entity, Index } from "./types.ts";
import type { Player } from "./store.ts";
import { available, missionState } from "./progress.ts";

export const pendingTotal = (p: Player) => p.pending.reduce((s, x) => s + x.amount, 0);
export const lootTotal = (p: Player) => p.loot.reduce((s, x) => s + x.value, 0);
/** Dinheiro em falta. Recompensas pendentes nunca entram no saldo. */
export const gap = (balance: number, target: number) => Math.max(0, target - balance);

export interface Earner { e: Entity; min: number; max: number | null; runs: number | null; repeatable: "unknown" }
/** Atividades já disponíveis com recompensa documentada, da maior para a menor. */
export function earners(p: Player, ix: Index, need = 0, opts: { noStory?: boolean } = {}): Earner[] {
  const out: Earner[] = [];
  for (const e of ix.data.entities) {
    const m = e.d.money;
    if (!m || e.hidden || !["mission", "operation", "activity"].includes(e.type)) continue;
    if (e.type === "mission") {
      if (!["available", "progress"].includes(missionState(e, p, ix))) continue;
      if (opts.noStory && (e.d.kind === "main" || e.d.kind === "task")) continue;
    } else if (p.found[e.id] || available(e, p, ix) !== "yes") continue;
    const min = m[0];
    out.push({ e, min, max: m[1], runs: need && min > 0 ? Math.ceil(need / min) : null, repeatable: "unknown" });
  }
  return out.sort((a, b) => b.min - a.min || (b.max ?? b.min) - (a.max ?? a.min));
}

/** Escolhe o menor conjunto de atividades cujo mínimo documentado cobre o valor em falta. */
export function pathToGoal(p: Player, ix: Index, need: number, opts: { noStory?: boolean } = {}) {
  const steps: Earner[] = [];
  let sum = 0;
  for (const x of earners(p, ix, need, opts)) {
    if (sum >= need) break;
    if (x.min <= 0) continue;
    steps.push(x);
    sum += x.min;
  }
  return { steps, sum, covers: sum >= need };
}
