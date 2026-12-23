"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUp, Camera, Mic, Sparkles, Square, Volume2, X } from "lucide-react";
import { localAnswer } from "@/lib/local-assistant";
import { shrink, toBase64 } from "@/lib/image";
import { HOSTED, replaceUrl } from "@/lib/platform";
import { useApp } from "@/components/app-context";
import { useErr } from "@/components/api";
import { getKV } from "@/components/client-store";
import { EntityRow, useArea } from "@/components/entity";
import { cat } from "@/components/labels";
import { Button, Chip, cx } from "@/components/ui";

interface Msg { role: "user" | "assistant"; text: string; refs?: string[]; img?: string; via?: "ai" | "local"; err?: boolean; busy?: string }
interface Rec { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: (e: { error: string }) => void; start(): void; stop(): void }
type RecCtor = new () => Rec;
let memory: Msg[] = [];

function Rich({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^)\s]+\))/g).map((x, i) => { const l = x.match(/^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/); return l ? <a key={i} href={l[2]} target="_blank" rel="noreferrer" className="text-pinkish underline">{l[1]}</a> : x.startsWith("**") ? <strong key={i}>{x.slice(2, -2)}</strong> : x; });
  const clean = text.replace(/\s*\[\[[a-z0-9-]*\]\]/g, "").replace(/\s*\[\[[a-z0-9-]*$/, "");
  return <div className="space-y-2 leading-relaxed">{clean.split("\n").filter((l) => l.trim()).map((l, i) => { const b = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/); return <p key={i} className={cx(b && "relative pl-4 before:absolute before:left-0 before:content-['•']")}>{inline(b ? b[1] : l.replace(/^#+\s*/, ""))}</p>; })}</div>;
}

function Chat() {
  const { L, p, ix, lang, status, online, toast } = useApp(); const err = useErr(); const area = useArea(); const sp = useSearchParams();
  const [msgs, setMsgs] = useState<Msg[]>(memory); const [text, setText] = useState(""); const [img, setImg] = useState<Blob | null>(null); const [url, setUrl] = useState<string | null>(null);
  const [rec, setRec] = useState(false); const [busy, setBusy] = useState(false);
  const recRef = useRef<Rec | null>(null); const abort = useRef<AbortController | null>(null); const end = useRef<HTMLDivElement>(null); const file = useRef<HTMLInputElement>(null); const started = useRef(false);
  const ai = status.ai && online;
  useEffect(() => { memory = msgs.filter((m) => !m.busy); if (msgs.length) end.current?.scrollIntoView({ block: "end" }); }, [msgs]);
  useEffect(() => () => { abort.current?.abort(); recRef.current?.stop(); window.speechSynthesis?.cancel(); }, []);

  const send = useCallback(async (q: string, image?: Blob | null, preview?: string | null) => {
    if (!ix || busy) return;
    const question = q.trim() || (image ? L("O que é isto no jogo?", "What is this in the game?", "¿Qué es esto en el juego?") : ""); if (!question) return;
    setText(""); setImg(null); setUrl(null);
    const user: Msg = { role: "user", text: question, img: preview ?? undefined };
    const past = memory.filter((m) => !m.err && m.text).slice(-10);
    const local = (note?: string): Msg => { const a = localAnswer(question, p, ix, lang); return { role: "assistant", text: (note ? note + "\n" : "") + a.text, refs: a.refs, via: "local" }; };
    if (!ai) {
      const note = image ? L("Reconhecer fotos precisa da IA, que não está ligada. Respondo só ao texto.", "Photo recognition needs the AI, which is off. Answering the text only.", "Reconocer fotos necesita la IA, que no está activa. Respondo solo al texto.") : undefined;
      setMsgs((m) => [...m, user, local(note)]); return;
    }
    setBusy(true);
    setMsgs((m) => [...m, user, { role: "assistant", text: "", busy: "think" }]);
    const patch = (f: (m: Msg) => Msg) => setMsgs((m) => [...m.slice(0, -1), f(m[m.length - 1])]);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const first = past.findIndex((m) => m.role === "user");
      const r = await fetch("/api/assistant", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang, kv: getKV(), messages: [...(first < 0 ? [] : past.slice(first)).map((m) => ({ role: m.role, text: m.text.slice(0, 8000) })), { role: "user", text: question }], ...(image ? { image: await toBase64(image) } : {}) }) });
      if (!r.ok || !r.body) { const { error } = (await r.json().catch(() => ({ error: "server" }))) as { error: string }; const { ApiError } = await import("@/components/api"); patch(() => local(err(new ApiError(error)))); return; }
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = ""; let ended = false;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += value; const lines = buf.split("\n"); buf = lines.pop()!;
        for (const l of lines) {
          const e = JSON.parse(l) as { t: string; v?: string; refs?: string[] };
          if (e.t === "text") patch((m) => ({ ...m, text: m.text + e.v }));
          if (e.t === "set") patch((m) => ({ ...m, text: e.v ?? "" }));
          if (e.t === "tool") patch((m) => ({ ...m, busy: e.v, text: m.text && !m.text.endsWith("\n") ? m.text + "\n" : m.text }));
          if (e.t === "done") { ended = true; patch((m) => ({ role: "assistant", text: m.text, refs: e.refs, via: "ai" })); }
          if (e.t === "error") { ended = true; patch((m) => e.v === "refusal" ? { role: "assistant", err: true, text: L("A IA recusou responder a isto.", "The AI declined to answer this.", "La IA rechazó responder a esto.") } : m.text && e.v === "incomplete" ? { ...m, busy: undefined, via: "ai", err: true, text: m.text + "\n" + L("Resposta incompleta.", "Incomplete answer.", "Respuesta incompleta.") } : local(L("A IA falhou. Resposta da base de dados:", "The AI failed. Answer from the database:", "La IA falló. Respuesta de la base de datos:"))); }
        }
      }
      if (!ended) patch(() => local(L("A ligação à IA caiu. Resposta da base de dados:", "The AI connection dropped. Answer from the database:", "Se cortó la conexión con la IA. Respuesta de la base de datos:")));
    } catch {
      patch((m) => ctl.signal.aborted ? { ...m, busy: undefined, err: true, text: m.text || L("Parado.", "Stopped.", "Detenido.") } : local(L("Sem ligação à IA. Resposta da base de dados:", "No AI connection. Answer from the database:", "Sin conexión con la IA. Respuesta de la base de datos:")));
    } finally { setBusy(false); abort.current = null; }
  }, [ix, busy, ai, p, lang, L, err]);

  const listen = useCallback(() => {
    if (rec) { recRef.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }; const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) { toast(L("Este navegador não tem ditado. Usa o microfone do teclado.", "This browser has no dictation. Use the keyboard microphone.", "Este navegador no tiene dictado. Usa el micrófono del teclado.")); return; }
    const r = new C(); r.lang = { pt: "pt-PT", en: "en-US", es: "es-ES" }[lang]; r.interimResults = true; let last = "";
    r.onresult = (e) => { last = Array.from(e.results).map((x) => x[0].transcript).join(""); setText(last); };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") toast(L("Não consegui usar o microfone. Confirma a permissão.", "Could not use the microphone. Check the permission.", "No pude usar el micrófono. Revisa el permiso.")); };
    r.onend = () => { setRec(false); recRef.current = null; };
    recRef.current = r; r.start(); setRec(true);
  }, [rec, lang, L, toast]);
  const q0 = sp.get("q"), mic = sp.get("mic");
  useEffect(() => {
    if (started.current || !ix || (!q0 && !mic)) return;
    const t = setTimeout(() => { started.current = true; replaceUrl("/assistant"); if (q0) void send(q0); else listen(); }, 350);
    return () => clearTimeout(t);
  }, [ix, q0, mic, send, listen]);

  const attach = async (f?: File) => { if (!f) return; try { const b = await shrink(f); setImg(b); setUrl(URL.createObjectURL(b)); } catch { toast(L("Não consegui abrir essa imagem.", "Could not open that image.", "No pude abrir esa imagen.")); } };
  const speak = (t: string) => { const s = window.speechSynthesis; if (!s) return; if (s.speaking) { s.cancel(); return; } const u = new SpeechSynthesisUtterance(t.replace(/\[\[[^\]]*\]\]|\*\*|\[([^\]]+)\]\([^)]+\)/g, "$1")); u.lang = { pt: "pt-PT", en: "en-US", es: "es-ES" }[lang]; s.speak(u); };
  const asks = [L("Onde encontro o Lamborghini Urus?", "Where do I find the Lamborghini Urus?", "¿Dónde encuentro el Lamborghini Urus?"), L("Quais são os carros sem localizador?", "Which cars have no tracker?", "¿Qué coches no tienen rastreador?"), L("Qual é o código deste cofre?", "What is this safe's code?", "¿Cuál es el código de esta caja fuerte?"), L("Como faço $200,000?", "How do I make $200,000?", "¿Cómo gano $200,000?"), L("Como recupero a relação com a Lucia?", "How do I repair the relationship with Lucia?", "¿Cómo recupero la relación con Lucia?"), L("O que posso fazer sem avançar a história?", "What can I do without advancing the story?", "¿Qué puedo hacer sin avanzar la historia?")];
  const work: Record<string, string> = { think: L("A pensar", "Thinking", "Pensando"), search_database: L("A procurar na base de dados", "Searching the database", "Buscando en la base de datos"), get_entity: L("A ler a ficha", "Reading the record", "Leyendo la ficha"), plan_money: L("A fazer contas", "Doing the math", "Haciendo cuentas"), web_search: L("A procurar na web", "Searching the web", "Buscando en la web") };
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col px-4 pt-5 sm:px-6">
      <header className="mb-4 flex items-center justify-between gap-3"><h1 className="text-[1.9rem] font-bold tracking-tight">{L("Assistente", "Assistant", "Asistente")}</h1>{msgs.length > 0 && <Button small v="ghost" onClick={() => { abort.current?.abort(); setMsgs([]); }}>{L("Nova conversa", "New chat", "Nueva conversación")}</Button>}</header>
      {!ai && !HOSTED && <p className="mb-4 rounded-2xl bg-s1 px-4 py-3 text-sm text-dim">{L("A IA não está ligada neste servidor ou estás offline. Respondo só com a base de dados verificada, e não reconheço fotos.", "The AI is not enabled on this server or you are offline. Answers come only from the verified database, without photo recognition.", "La IA no está activada en este servidor o estás sin conexión. Respondo solo con la base de datos verificada, sin reconocer fotos.")}</p>}
      {!ai && HOSTED && <p className="mb-4 rounded-2xl bg-s1 px-4 py-3 text-sm text-dim">{L("A IA não está disponível aqui. Respondo só com a base de dados verificada.", "The AI is not available here. Answers come only from the verified database.", "La IA no está disponible aquí. Respondo solo con la base de datos verificada.")}</p>}
      <div className="flex-1 space-y-5 pb-4" aria-live="polite" aria-busy={busy}>
        {!msgs.length && <div className="pt-4"><p className="mb-4 text-lg">{L("Pergunta por texto, voz ou foto. Conto com o teu capítulo, dinheiro e veículos.", "Ask by text, voice or photo. I factor in your chapter, money and vehicles.", "Pregunta por texto, voz o foto. Tengo en cuenta tu capítulo, dinero y vehículos.")}</p><div className="flex flex-wrap gap-2">{asks.map((a) => <Chip key={a} onClick={() => void send(a)} className="min-h-10 rounded-2xl bg-s2 px-4 py-2 text-left text-sm hover:bg-s3">{a}</Chip>)}</div></div>}
        {msgs.map((m, i) => m.role === "user" ? <div key={i} className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-lg bg-s3 px-4 py-2.5">{m.img && <img src={m.img} alt={L("Foto enviada", "Sent photo", "Foto enviada")} className="mb-2 max-h-60 rounded-2xl" />}{m.text}</div>
          : <div key={i}>{m.text && <Rich text={m.text} />}{m.busy && <p className="mt-1 flex animate-pulse items-center gap-2 text-dim"><Sparkles size={16} />{work[m.busy] ?? work.think}</p>}
            {!!m.refs?.length && <div className="mt-3 grid gap-2">{m.refs.map((r) => ix?.byId.get(r)).filter((e) => !!e).slice(0, 8).map((e) => <EntityRow key={e.id} e={e} extra={[area(e), cat(e.cat ?? e.type, lang)].filter(Boolean).join(" · ")} />)}</div>}
            {m.via && <div className="mt-1 flex items-center gap-2 text-sm text-dim"><span>{m.via === "ai" ? L("Resposta da IA. Confirma nas fontes.", "AI answer. Check the sources.", "Respuesta de IA. Confirma en las fuentes.") : L("Base de dados verificada", "Verified database", "Base de datos verificada")}</span><button type="button" onClick={() => speak(m.text)} aria-label={L("Ouvir", "Listen", "Escuchar")} className="grid size-10 place-items-center rounded-full hover:bg-s2 hover:text-white"><Volume2 size={17} /></button></div>}</div>)}
        <div ref={end} className="h-36 scroll-mt-0 lg:h-24" />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text, img, url); }} className="glass fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 border-t border-white/8 px-3 py-2.5 lg:bottom-0 lg:left-64">
        <div className="mx-auto max-w-3xl">{url && <div className="relative mb-2 w-fit"><img src={url} alt="" className="h-20 rounded-xl" /><button type="button" aria-label={L("Remover foto", "Remove photo", "Quitar foto")} onClick={() => { setImg(null); setUrl(null); }} className="absolute -right-2 -top-2 grid size-8 place-items-center rounded-full bg-s4"><X size={15} /></button></div>}
          <div className="flex items-center gap-1.5"><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void attach(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" aria-label={L("Enviar foto", "Send photo", "Enviar foto")} onClick={() => file.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-full bg-s3 hover:bg-s4"><Camera size={19} /></button>
            <button type="button" aria-label={rec ? L("Parar ditado", "Stop dictation", "Parar dictado") : L("Falar", "Speak", "Hablar")} aria-pressed={rec} onClick={listen} className={cx("grid size-11 shrink-0 place-items-center rounded-full", rec ? "animate-pulse bg-red-500" : "bg-s3 hover:bg-s4")}><Mic size={19} /></button>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label={L("A tua pergunta", "Your question", "Tu pregunta")} placeholder={L("Pergunta sobre GTA VI", "Ask about GTA VI", "Pregunta sobre GTA VI")} className="field rounded-full px-4" />
            {busy ? <button type="button" aria-label={L("Parar", "Stop", "Parar")} onClick={() => abort.current?.abort()} className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-black"><Square size={16} fill="currentColor" /></button> : <button type="submit" aria-label={L("Enviar", "Send", "Enviar")} disabled={!text.trim() && !img} className="grid size-11 shrink-0 place-items-center rounded-full bg-sun text-black disabled:opacity-40"><ArrowUp size={20} strokeWidth={2.6} /></button>}</div></div>
      </form>
    </div>
  );
}
export default function AssistantPage() { return <Suspense><Chat /></Suspense>; }
