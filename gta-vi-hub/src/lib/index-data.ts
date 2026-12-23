import type { Dataset, Entity, EntityType, Index } from "./types.ts";

export function buildIndex(data: Dataset): Index {
  const byId = new Map<string, Entity>();
  const byType = new Map<EntityType, Entity[]>();
  for (const e of data.entities) {
    byId.set(e.id, e);
    const list = byType.get(e.type);
    if (list) list.push(e);
    else byType.set(e.type, [e]);
  }
  return { data, byId, byType, region: new Map(data.regions.map((r) => [r.id, r])) };
}
