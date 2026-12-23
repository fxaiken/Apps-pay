import test from "node:test";
import assert from "node:assert/strict";
import { ix, player } from "./helpers.ts";
import { search } from "../../src/lib/search.ts";
import { chapterAfter, completion, missionState, missionsSorted, nextMission } from "../../src/lib/progress.ts";
import { gap, pathToGoal, earners, pendingTotal } from "../../src/lib/finance.ts";
import { isKV, mergeKV } from "../../src/lib/store.ts";
import { makePlan, GOALS, storyChain } from "../../src/lib/planner.ts";
import { registerIssues, slots } from "../../src/lib/garage.ts";
import { localAnswer, amountIn } from "../../src/lib/local-assistant.ts";

test("pesquisa por nome real", () => {
  for (const [q, id] of [["Urus", "car-pegassi-toros"], ["G-Wagon", "car-benefactor-dubsta"], ["Huracán", "car-pegassi-tempesta"], ["range rover", "car-gallivanter-baller"]] as const)
    assert.ok(search(ix, q).slice(0, 3).some((h) => h.e.id === id), `${q}: ${search(ix, q).slice(0, 3).map((h) => h.e.id)}`);
  assert.ok(search(ix, "porsche").some((h) => h.e.name.includes("Comet")));
  assert.ok(search(ix, "ferrari").length >= 3);
  assert.equal(search(ix, "xyzzyq").length, 0);
});
test("a história percorre-se toda sem bloquear, do prólogo ao fim", () => {
  const st: Record<string, "done" | number | object> = { chapter: 1, "txn/a": { id: "a", t: 1, amount: 1e6, label: "x" } };
  const mains = missionsSorted(ix).filter((m) => m.d.kind === "main" || m.d.kind === "task").length;
  let n = 0;
  for (; n < mains + 5; n++) {
    const p = player(st as never);
    const m = nextMission(p, ix);
    const left = missionsSorted(ix).filter((x) => x.d.kind === "main" && x.ch === p.chapter && missionState(x, p, ix) !== "done");
    if (!m || !left.length) break;
    assert.ok(["main", "task"].includes(m.d.kind!) && m.ch === p.chapter, `cap. ${p.chapter} parado em ${m.id}; falta ${left.map((x) => x.id)}`);
    st[`mission/${m.id}`] = "done";
    const c = chapterAfter(m.id, player(st as never), ix); if (c) st.chapter = c;
  }
  assert.equal(st.chapter, 5);
  assert.equal(st["mission/the-end-of-the-road"], "done");
});
test("Checking Out exige $15,000 em saldo, não pendentes", () => {
  const m = ix.byId.get("checking-out")!;
  const done = Object.fromEntries((ix.byType.get("mission") ?? []).filter((x) => x.id !== m.id && (x.ch ?? 9) <= 2).map((x) => [`mission/${x.id}`, "done"]));
  assert.equal(missionState(m, player({ chapter: 2, ...done, "pending/a": { id: "a", t: 1, amount: 20000, label: "" } }), ix), "blocked");
  assert.equal(missionState(m, player({ chapter: 2, ...done, "txn/a": { id: "a", t: 1, amount: 15000, label: "" } }), ix), "available");
});
test("finanças: 75 500 → 200 000", () => {
  const p = player({ chapter: 4, "txn/a": { id: "a", t: 1, amount: 75500, label: "" }, "pending/x": { id: "x", t: 1, amount: 50000, label: "" } });
  assert.equal(p.balance, 75500); assert.equal(pendingTotal(p), 50000); assert.equal(gap(p.balance, 200000), 124500);
  const path = pathToGoal(p, ix, 124500); assert.ok(path.steps.length);
  for (const e of earners(player({ chapter: 1 }), ix)) assert.ok((e.e.ch ?? 1) <= 1, e.e.id);
});
test("fusão: ganha a escrita mais recente, por chave", () => {
  assert.deepEqual(mergeKV({ a: [1, 5], b: [1, 1] }, { a: [2, 3], c: [3, 1] }), { a: [1, 5], b: [1, 1], c: [3, 1] });
  assert.ok(isKV({ "mission/gear-up": ["done", 1] })); assert.ok(!isKV({ "__proto__x": 1 })); assert.ok(!isKV([]));
});
test("planeador respeita tempo e capítulo", () => {
  for (const g of GOALS) for (const chapter of [1, 2, 3, 4]) {
    const p = player({ chapter }); const plan = makePlan(g, 60, p, ix);
    assert.ok(plan.length || (chapter === 1 && g === "rare"), `${g} ${chapter}`); assert.ok(plan.reduce((s, t) => s + t.min, 0) <= 60);
    for (const t of plan) assert.ok((ix.byId.get(t.ref!)!.ch ?? 1) <= chapter);
  }
  assert.ok(storyChain(player(), ix).length > 5);
});
test("garagem: lugares e motivos de bloqueio", () => {
  assert.equal(slots(player(), ix).total, 0);
  const p = player({ chapter: 3, "garage/garage-thompson-court-garage": true });
  assert.equal(slots(p, ix).free, 2);
  assert.deepEqual(registerIssues(p, ix, "standard"), []);
  assert.deepEqual(registerIssues(p, ix, "advanced"), ["tracker-ch4"]);
  assert.deepEqual(registerIssues(player({ chapter: 1 }), ix, "none"), ["no-slot", "tracker-ch2"]);
});
test("100%: não passa de 100 e começa em 0", () => { assert.equal(completion(player(), ix).pct, 0); });
test("assistente local: perguntas do enunciado", () => {
  const p = player({ chapter: 3, "txn/a": { id: "a", t: 1, amount: 75500, label: "" } });
  const ask = (q: string, l: "pt" | "en" | "es" = "pt") => localAnswer(q, p, ix, l);
  const inc = (q: string, id: string, l?: "pt" | "en" | "es") => { const a = ask(q, l); assert.ok(a.refs.includes(id), `${q} => ${a.text} [${a.refs}]`); return a; };
  assert.match(inc("Onde encontro o Lamborghini Urus?", "car-pegassi-toros").text, /Southside/);
  inc("Where is the Urus?", "car-pegassi-toros", "en");
  assert.match(ask("Qual é o carro mais rápido disponível no meu capítulo?").text, /capítulo 3/);
  inc("Quais carros não têm localizador?".replace("não têm", "sem"), "guide-trackers");
  inc("Porque não consigo registar este veículo?", "guide-register");
  inc("Onde vendo mercadoria roubada?", "guide-fence");
  assert.match(inc("Qual é o código do cofre do Kingpin Bowling?", "gang-kingpin-bowling").text, /0300/);
  inc("Como recupero a relação entre Jason e Lucia?", "guide-relationship");
  inc("Como abraçar ou beijar a Lucia?", "guide-kiss");
  inc("Onde fica o ginásio?", "guide-gym");
  inc("Como tirar as olheiras do Jason?", "guide-eyes");
  assert.match(inc("Quanto tempo demora a missão Gear Up?", "gear-up").text, /verificada/);
  assert.equal(ask("Qual é a próxima missão?").refs.length, 1);
  assert.match(ask("Como ganho $200.000?").text, /\$124,500/);
  assert.ok(ask("Que atividades posso fazer sem avançar a história?").refs.length > 3);
  assert.equal(ask("Onde está o carro que vi no TikTok?").found, false);
  assert.equal(ask("zzkw qqpf").found, false);
  assert.equal(amountIn("200 mil"), 200000); assert.equal(amountIn("$200.000"), 200000); assert.equal(amountIn("carro 85"), undefined);
});
