import test from "node:test";
import assert from "node:assert/strict";
import { data, ix } from "./helpers.ts";

test("cada registo tem fonte, estado e id único", () => {
  assert.equal(ix.byId.size, data.entities.length);
  for (const e of data.entities) {
    assert.ok(e.src.length > 0 && e.src.every((s) => data.sources[s]?.url.startsWith("https://")), e.id);
    assert.ok(["official", "gameplay", "community", "unconfirmed", "outdated"].includes(e.st), e.id);
    assert.ok(/^[A-Za-z0-9_.:-]{1,80}$/.test(e.id), e.id);
    if (e.region) assert.ok(ix.region.has(e.region), e.id);
    for (const r of [...(e.d.pre ?? []), e.d.after, e.d.base, e.d.character, e.d.place, e.d.from, e.d.mission].filter((x): x is string => !!x)) assert.ok(ix.byId.has(r), `${e.id} -> ${r}`);
    if (e.note) assert.ok(e.note.pt && e.note.en && e.note.es, e.id);
  }
});
test("missões: capítulos completos e sem ciclos", () => {
  const ms = ix.byType.get("mission")!;
  for (const c of [1, 2, 3, 4, 5]) assert.ok(ms.some((m) => m.ch === c && m.d.kind === "main"));
  const seen = new Map<string, number>();
  const visit = (id: string): void => {
    if (seen.get(id) === 2) return;
    assert.notEqual(seen.get(id), 1, `ciclo em ${id}`);
    seen.set(id, 1); for (const p of ix.byId.get(id)!.d.pre ?? []) visit(p); seen.set(id, 2);
  };
  ms.forEach((m) => visit(m.id));
  for (const m of ms) if (m.d.objsPt) assert.equal(m.d.objsPt.length, m.d.objs!.length, m.id);
  for (const m of ms) for (const p of m.d.pre ?? []) assert.ok((ix.byId.get(p)!.ch ?? 1) <= (m.ch ?? 5), `${m.id} <- ${p}`);
});
test("troféus: 55", () => assert.equal(ix.byType.get("trophy")!.length, 55));
