import type { Entity, Index, Lang } from "./types.ts";
import type { Player } from "./store.ts";
import { norm, pick, money, moneyRange, title } from "./text.ts";
import { search } from "./search.ts";
import { available, blockers, hiddenBySpoiler, missionState, missionsSorted, nextMission, vehicleChapter } from "./progress.ts";
import { earners, gap, pathToGoal } from "./finance.ts";

export interface LocalAnswer { text: string; refs: string[]; found: boolean }

const STOP = new Set(("a o as os um uma de do da dos das em no na nos nas e que qual quais onde como para por com me meu minha mais eu posso esta este isto ha esse essa ao se ser foi tem ter fica encontro encontrar existe existem preciso quero carro " +
  "the an of in on at to is are where what which how do does can i my for with get find it this that there best " +
  "el la los las un una del en y cual cuales donde como para por con mi mis mas puedo esta este hay se ser tiene encuentro encontrar quiero necesito gta vi 6 jogo juego game").split(" "));

export function amountIn(q: string): number | undefined {
  const m = q.match(/\$?\s*(\d{1,3}(?:[.,\s]\d{3})+|\d+)\s*(k|mil|m|milhoes|millones|million)?\b/i);
  if (!m) return undefined;
  const n = Number(m[1].replace(/[.,\s]/g, ""));
  const u = m[2]?.toLowerCase();
  const v = u === "k" || u === "mil" ? n * 1000 : u ? n * 1e6 : n;
  return v >= 500 ? v : undefined;
}

export function localAnswer(question: string, p: Player, ix: Index, lang: Lang): LocalAnswer {
  const T = (pt: string, en: string, es: string) => ({ pt, en, es })[lang];
  const q = norm(question);
  const has = (re: RegExp) => re.test(q);
  const nm = (e: Entity) => title(e, lang);
  const reg = (e: Entity) => (e.region ? ix.region.get(e.region)?.name : undefined);
  const guide = (id: string, extra: string[] = []): LocalAnswer => {
    const g = ix.byId.get(`guide-${id}`);
    return g ? { text: pick(g.note, lang), refs: [g.id, ...extra], found: true } : none();
  };
  const none = (): LocalAnswer => ({
    text: T("Não encontrei isto na base de dados verificada, por isso não vou adivinhar. Tenta o nome do veículo, da missão ou do local.",
      "I could not find this in the verified database, so I will not guess. Try the vehicle, mission or place name.",
      "No encontré esto en la base de datos verificada, así que no voy a adivinar. Prueba con el nombre del vehículo, la misión o el lugar."), refs: [], found: false });
  const terms = q.split(" ").filter((w) => !STOP.has(w)).join(" ");

  if (has(/tiktok|instagram|reels?\b|video que vi|youtube/))
    return { text: T("Não consigo abrir vídeos do TikTok nem de outras redes. Diz-me a marca, a cor ou o nome que aparece no vídeo, ou envia uma captura de ecrã com a IA ligada, e procuro na base de dados.",
      "I cannot open TikTok or other social videos. Tell me the brand, color or name shown, or send a screenshot with the AI enabled, and I will search the database.",
      "No puedo abrir vídeos de TikTok ni de otras redes. Dime la marca, el color o el nombre que aparece, o envía una captura con la IA activada, y lo busco en la base de datos."), refs: [], found: false };

  const amount = amountIn(q);
  if (amount && has(/ganh|gan[ae]r|chegar|llegar|earn|make|reach|juntar|consig|conseguir|dinheiro|dinero|money|get\b/)) {
    const need = gap(p.balance, amount);
    if (need === 0) return { text: T(`Já tens ${money(p.balance)}: a meta de ${money(amount)} está cumprida.`, `You already have ${money(p.balance)}: the ${money(amount)} goal is met.`, `Ya tienes ${money(p.balance)}: la meta de ${money(amount)} está cumplida.`), refs: [], found: true };
    const path = pathToGoal(p, ix, need);
    if (!path.steps.length) return { ...guide("money"), text: T(`Faltam ${money(need)}. Não tenho atividades com recompensa verificada disponíveis neste momento.`, `You need ${money(need)} more. I have no activities with a verified reward available right now.`, `Faltan ${money(need)}. No tengo actividades con recompensa verificada disponibles ahora.`) + "\n\n" + pick(ix.byId.get("guide-money")?.note, lang) };
    const lines = path.steps.slice(0, 8).map((s) => `• ${nm(s.e)}: ${moneyRange(s.e.d.money, lang)}`);
    return { text: T(`Tens ${money(p.balance)} e faltam ${money(need)} para ${money(amount)}. Já disponível para ti, com recompensa documentada:`, `You have ${money(p.balance)} and need ${money(need)} more to reach ${money(amount)}. Available to you now, with a documented reward:`, `Tienes ${money(p.balance)} y faltan ${money(need)} para ${money(amount)}. Disponible para ti, con recompensa documentada:`) + "\n" + lines.join("\n") + "\n\n" +
      (path.covers ? T(`Somando só os valores mínimos: ${money(path.sum)}.`, `Counting only the minimum values: ${money(path.sum)}.`, `Sumando solo los valores mínimos: ${money(path.sum)}.`) : T(`Os mínimos somam ${money(path.sum)}, ainda não chegam. Avança na história para abrires operações maiores.`, `The minimums add up to ${money(path.sum)}, not enough yet. Progress the story to open bigger operations.`, `Los mínimos suman ${money(path.sum)}, aún no alcanzan. Avanza en la historia para abrir operaciones mayores.`)), refs: path.steps.slice(0, 8).map((s) => s.e.id), found: true };
  }

  if (has(/(proxima|seguinte|siguiente|next)\b.*(missao|mision|mission)|(missao|mision|mission).*(proxima|seguinte|siguiente|next)|(missao|mission|mision).*(agora|fazer|ahora|now)/)) {
    const m = nextMission(p, ix);
    if (!m) return none();
    const hidden = hiddenBySpoiler(m, p);
    return { text: T(`A próxima missão é ${hidden ? "uma missão com spoilers" : `"${nm(m)}"`}, capítulo ${m.ch}.`, `Your next mission is ${hidden ? "one with spoilers" : `"${nm(m)}"`}, Chapter ${m.ch}.`, `La siguiente misión es ${hidden ? "una con spoilers" : `"${nm(m)}"`}, capítulo ${m.ch}.`) + (m.d.start && !hidden ? " " + T(`Começa em: ${m.d.start}.`, `Starts at: ${m.d.start}.`, `Empieza en: ${m.d.start}.`) : ""), refs: [m.id], found: true };
  }
  if (has(/sem avancar|sin avanzar|without (advancing|progress)|sem fazer a historia|side activit|atividades? (secund|posso)|actividades/)) {
    const side = missionsSorted(ix).filter((m) => ["optional", "stranger"].includes(m.d.kind ?? "") && ["available", "progress"].includes(missionState(m, p, ix))).slice(0, 5);
    const jobs = earners(p, ix, 0, { noStory: true }).filter((x) => x.e.type === "operation").slice(0, 3).map((x) => x.e);
    const sec = (ix.byType.get("secret") ?? []).filter((s) => !p.found[s.id] && available(s, p, ix) === "yes").slice(0, 3);
    const all = [...side, ...jobs, ...sec];
    return all.length ? { text: T("Nada disto avança a história principal:", "None of these advance the main story:", "Nada de esto avanza la historia principal:") + "\n" + all.map((e) => `• ${nm(e)}${reg(e) ? ` (${reg(e)})` : ""}`).join("\n"), refs: all.map((e) => e.id), found: true } : none();
  }
  if (has(/olheira|ojera|dark circle|tired|cansad|sleep|dormir|sono\b|sueno/)) return guide("eyes", ["act-rest"]);
  if (has(/rapido|fastest|veloz|quickest|faster/) && !has(/dinheiro|dinero|money|cash|viaj|travel/)) {
    const withStats = (ix.byType.get("vehicle") ?? []).filter((v) => v.d.stats?.speed);
    const mine = withStats.filter((v) => { const c = vehicleChapter(v); return c !== undefined && c <= p.chapter; }).sort((a, b) => b.d.stats!.speed! - a.d.stats!.speed!).slice(0, 5);
    const top = [...withStats].sort((a, b) => b.d.stats!.speed! - a.d.stats!.speed!)[0];
    const g = T(`O mais rápido medido em todo o jogo é ${top?.name} (${top?.d.stats?.speed}/10).`, `The fastest measured in the whole game is ${top?.name} (${top?.d.stats?.speed}/10).`, `El más rápido medido en todo el juego es ${top?.name} (${top?.d.stats?.speed}/10).`);
    if (!mine.length) return { text: T(`Não tenho nenhum carro com velocidade medida e acesso confirmado no capítulo ${p.chapter}.`, `I have no car with a measured speed and confirmed access in Chapter ${p.chapter}.`, `No tengo ningún coche con velocidad medida y acceso confirmado en el capítulo ${p.chapter}.`) + " " + g, refs: [top.id, "guide-fastest"], found: true };
    return { text: T(`Dos que têm acesso confirmado até ao capítulo ${p.chapter}, o mais rápido é ${mine[0].name}, com ${mine[0].d.stats!.speed}/10.`, `Among cars with confirmed access by Chapter ${p.chapter}, the fastest is ${mine[0].name}, at ${mine[0].d.stats!.speed}/10.`, `De los que tienen acceso confirmado hasta el capítulo ${p.chapter}, el más rápido es ${mine[0].name}, con ${mine[0].d.stats!.speed}/10.`) + "\n" + mine.slice(1).map((v) => `• ${v.name}: ${v.d.stats!.speed}/10`).join("\n") + "\n\n" + g, refs: [...mine.map((v) => v.id), top.id], found: true };
  }
  if (has(/(sem|sin|no|without) (localizador|rastreador|tracker)/)) {
    const cars = (ix.byType.get("vehicle") ?? []).filter((v) => v.d.tracker === "none" || v.d.trackerSpot === "none");
    const shown = [...cars].sort((a, b) => Number(!!b.region) - Number(!!a.region)).slice(0, 8);
    return { text: T(`Há ${cars.length} veículos sem localizador documentados. Alguns deles:`, `${cars.length} vehicles without a tracker are documented. Some of them:`, `Hay ${cars.length} vehículos sin rastreador documentados. Algunos:`) + "\n" + shown.map((v) => `• ${v.name}${reg(v) ? ` (${reg(v)})` : ""}`).join("\n"), refs: [...shown.map((v) => v.id), "guide-trackers"], found: true };
  }
  if (has(/regist(ar|er|rar|o)|matricula|plate/)) return guide("register", ["guide-trackers"]);
  if (has(/(codigo|code|combina).*(cofre|safe|caja|porta|door)|(cofre|safe|caja fuerte).*(codigo|code|combina)|(codigo|code)\b/)) {
    const t = terms.split(" ").filter((w) => !/^(codigo|code|cofre|safe|caja|fuerte|combinacao|combinacion|combination|porta|door)$/.test(w)).join(" ");
    const hit = t ? search(ix, t, { limit: 30 }).map((h) => h.e).find((e) => e.d.code) : undefined;
    if (hit) return { text: `${nm(hit)}: ${hit.d.code}.${hit.note ? " " + pick(hit.note, lang) : ""}`, refs: [hit.id], found: true };
    const list = (ix.byType.get("operation") ?? []).filter((e) => e.d.code);
    return { text: pick(ix.byId.get("guide-safecodes")?.note, lang) + "\n\n" + T("Diz-me o local, ou vê a lista:", "Tell me the location, or see the list:", "Dime el lugar, o mira la lista:"), refs: ["guide-safecodes", ...list.slice(0, 6).map((e) => e.id)], found: true };
  }
  if (has(/(vend|sell|fence)/) && has(/carro|coche|car\b|cars|veiculo|vehicul|vehicle/)) return guide("sellcars", ["cardealer-moses-garage", "cardealer-leonida-auto-world-randy"]);
  if (has(/(vend|sell|fence|comprador|perista)/)) {
    const f = (ix.byType.get("place") ?? []).filter((x) => x.cat === "fence" && (x.ch ?? 1) <= p.chapter);
    return guide("fence", f.slice(-3).map((x) => x.id));
  }
  if (has(/abrac|beij|\bkiss|\bhug|besar|beso|abraz/)) return guide("kiss", ["act-hug"]);
  if (has(/relac|relationship|relacion|zangad|enfadad|mad at/)) return guide("relationship", ["act-greet", "act-drink", "act-texts"]);
  if (has(/trocar de person|switch char|cambiar de person|trocar para|switch to/)) return guide("switch");
  if (has(/ginasio|gimnasio|\bgym|treinar|entrenar|work ?out/)) return guide("gym", (ix.byType.get("place") ?? []).filter((x) => x.cat === "gym").sort((a, b) => (a.d.price ?? 0) - (b.d.price ?? 0)).slice(0, 5).map((x) => x.id));
  if (has(/quanto tempo|how long|cuanto (tiempo|dura)|duracao|duracion|demora|dura\b/)) {
    const m = search(ix, terms.replace(/\b(tempo|tiempo|quanto|cuanto|demora|dura|duracao|duracion|missao|mission|mision|long|take|takes)\b/g, " "), { types: ["mission"], limit: 1 })[0]?.e;
    const mine = m && p.times[m.id] ? T(` O teu tempo registado: ${Math.round(p.times[m.id] / 60000)} min.`, ` Your recorded time: ${Math.round(p.times[m.id] / 60000)} min.`, ` Tu tiempo registrado: ${Math.round(p.times[m.id] / 60000)} min.`) : "";
    const g = guide("duration", m ? [m.id] : []);
    return { ...g, text: g.text + mine };
  }

  const hits = terms ? search(ix, terms, { limit: 6 }) : [];
  if (!hits.length) {
    // Sem resultado com todas as palavras: tenta a palavra mais específica, sem fingir certeza.
    const w = terms.split(" ").filter((x) => x.length > 3).sort((a, b) => b.length - a.length);
    for (const x of w) { const h = search(ix, x, { limit: 4 }); if (h.length && h[0].score >= 8) { hits.push(...h); break; } }
  }
  if (!hits.length) return none();
  const top = hits[0].e;
  if (hiddenBySpoiler(top, p)) return { text: T("Encontrei isto, mas contém spoilers. Desliga o modo sem spoilers no perfil para veres.", "I found this, but it contains spoilers. Turn off no-spoiler mode in your profile to see it.", "Encontré esto, pero contiene spoilers. Desactiva el modo sin spoilers en tu perfil para verlo."), refs: [], found: true };
  const bits: string[] = [];
  bits.push(top.d.real ? T(`No jogo chama-se ${top.name}, inspirado em ${top.d.real}.`, `In game it is called ${top.name}, inspired by the ${top.d.real}.`, `En el juego se llama ${top.name}, inspirado en ${top.d.real}.`) : `${nm(top)}.`);
  if (top.note) bits.push(pick(top.note, lang));
  if (reg(top)) bits.push(T(`Zona: ${reg(top)}.`, `Area: ${reg(top)}.`, `Zona: ${reg(top)}.`));
  if (top.d.code && !top.note?.en.includes(top.d.code)) bits.push(T(`Código: ${top.d.code}.`, `Code: ${top.d.code}.`, `Código: ${top.d.code}.`));
  if (top.d.randy) bits.push(T(`O Randy paga ${money(top.d.randy)}.`, `Randy pays ${money(top.d.randy)}.`, `Randy paga ${money(top.d.randy)}.`));
  if (top.d.money) bits.push(T(`Recompensa: ${moneyRange(top.d.money, lang)}.`, `Reward: ${moneyRange(top.d.money, lang)}.`, `Recompensa: ${moneyRange(top.d.money, lang)}.`));
  const ch = top.type === "vehicle" ? vehicleChapter(top) : top.ch;
  if (ch && ch > p.chapter) bits.push(T(`Atenção: só a partir do capítulo ${ch}; estás no ${p.chapter}.`, `Note: from Chapter ${ch} only; you are in ${p.chapter}.`, `Atención: solo desde el capítulo ${ch}; estás en el ${p.chapter}.`));
  if (top.type === "mission") { const b = blockers(top, p, ix); if (b.length) bits.push(T("Falta fazer antes: ", "Complete first: ", "Falta hacer antes: ") + b.map((id) => ix.byId.get(id)?.name).join(", ") + "."); }
  if (top.type === "vehicle" && !top.region && !top.note) bits.push(T("Localização não confirmada nas nossas fontes.", "Location not confirmed in our sources.", "Ubicación no confirmada en nuestras fuentes."));
  return { text: bits.join(" "), refs: hits.filter((h) => h.score >= hits[0].score * 0.5 && !hiddenBySpoiler(h.e, p)).slice(0, 5).map((h) => h.e.id), found: true };
}
