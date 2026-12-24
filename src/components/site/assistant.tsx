"use client";

import { useState, type FormEvent } from "react";
import { Img, L, Price } from "./bits";
import { useSite } from "./state";

interface Turn {
  role: "user" | "assistant";
  text: string;
  products?: { id: string; name: string; price: number | null; image: string }[];
}

export function Assistant() {
  const { t } = useSite();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("text") ?? "").trim();
    if (!text || busy) return;
    const next: Turn[] = [...turns, { role: "user", text }];
    setTurns(next);
    setError("");
    setBusy(true);
    form.reset();
    const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.map(({ role, text }) => ({ role, text })) }) }).catch(() => null);
    if (res?.ok) {
      const answer = (await res.json()) as { reply: string; products: Turn["products"] };
      setTurns([...next, { role: "assistant", text: answer.reply, products: answer.products }]);
    } else {
      setTurns(turns);
      setError(res?.status === 429 ? t("Chegaste ao limite de perguntas por agora. Usa o formulário abaixo.", "You’ve reached the question limit for now. Use the form below.") : t("Não houve resposta. Tenta outra vez.", "No answer came back. Try again."));
    }
    setBusy(false);
  }
  return (
    <div className="max-w-2xl">
      <div aria-live="polite" className="flex flex-col gap-5">
        {turns.map((turn, i) => (
          <div key={i} className={turn.role === "user" ? "quiet" : "lead"}>
            <span className="sr-only">{turn.role === "user" ? t("Tu", "You") : t("Assistente", "Assistant")}: </span>
            <p className="whitespace-pre-line">{turn.text}</p>
            {turn.products && turn.products.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-4">
                {turn.products.map((p) => <li key={p.id} className="w-32 text-sm"><L href={`/shop/${p.id}`}><span className="relative block aspect-square bg-[#e4dccb]"><Img src={p.image} alt="" sizes="128px" className="object-contain p-1.5" /></span><span className="mt-1 block font-semibold">{p.name}</span></L><Price mzn={p.price} /></li>)}
              </ul>
            )}
          </div>
        ))}
        {busy && <p className="quiet">{t("A ver…", "Looking…")}</p>}
      </div>
      <form onSubmit={ask} className="mt-4">
        <label htmlFor="ask" className="text-sm">{t("Pergunta sobre peças, combinações ou entregas", "Ask about pieces, outfits or delivery")}</label>
        <div className="flex items-end gap-4"><input id="ask" name="text" maxLength={500} required autoComplete="off" className="field flex-1" /><button type="submit" disabled={busy} className="link min-h-12 font-semibold">{t("Perguntar", "Ask")}</button></div>
        <p role="alert" className="mt-2 min-h-5 text-sm">{error}</p>
      </form>
      <p className="quiet text-sm">{t("Quem responde é uma IA com os dados da loja; pode enganar-se. Não escrevas dados pessoais.", "Answers come from an AI using the shop’s data; it can be wrong. Don’t share personal details.")}</p>
    </div>
  );
}
