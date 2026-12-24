"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { saveContent } from "@/app/admin/actions";
import { blank, type FieldDef } from "@/lib/store/schema";

type Doc = Record<string, unknown>;
type Choices = Record<string, [string, string][]>;

/** Datas no painel são sempre na hora de Maputo (UTC+2, sem hora de verão). */
const toLocal = (iso: string) => (iso ? new Date(Date.parse(iso) + 7_200_000).toISOString().slice(0, 16) : "");
const fromLocal = (value: string) => (value ? new Date(`${value}:00+02:00`).toISOString() : "");

export function ImageField({ value, onChange, label }: { value: string; onChange: (src: string) => void; label: string }) {
  const [state, setState] = useState("");
  async function upload(file: File | undefined) {
    if (!file) return;
    setState("A carregar…");
    const body = new FormData();
    body.set("file", file);
    const res = await fetch("/api/admin/media", { method: "POST", body }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { src?: string; error?: string } | null;
    if (json?.src) onChange(json.src);
    setState(json?.src ? "" : (json?.error ?? "Não foi possível carregar (máximo 4 MB)."));
  }
  return (
    <div className="flex flex-wrap items-start gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {value && <img src={value} alt="" className="size-24 border border-[#d9d6ce] bg-[#ece9e1] object-contain" />}
      <div className="min-w-56 flex-1">
        <input type="file" accept="image/*" aria-label={`Carregar: ${label}`} onChange={(e) => void upload(e.target.files?.[0])} className="block text-sm" />
        <input value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="/media/…" aria-label={`Endereço: ${label}`} className="field mt-2" />
        <p role="status" className="text-sm">{state}</p>
      </div>
    </div>
  );
}

function Input({ field, value, onChange, choices }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void; choices: Choices }) {
  const id = useId();
  const [draft, setDraft] = useState(field.type === "strings" ? (value as string[]).join(", ") : "");
  const help = field.help && <p className="quiet mt-1 text-sm">{field.help}</p>;
  const label = <label htmlFor={id} className="mb-1 block font-semibold">{field.label}</label>;
  switch (field.type) {
    case "bool":
      return <div><label className="flex min-h-10 items-center gap-2.5 font-semibold"><input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="size-5" />{field.label}</label>{help}</div>;
    case "bi": case "biarea": {
      const both = value as { pt: string; en: string };
      return (
        <fieldset><legend className="mb-1 font-semibold">{field.label}</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {(["pt", "en"] as const).map((l) => (
              <label key={l} className="block"><span className="quiet text-sm">{l === "pt" ? "Português" : "Inglês"}</span>
                {field.type === "bi" ? <input value={both[l]} onChange={(e) => onChange({ ...both, [l]: e.target.value })} className="field" /> : <textarea value={both[l]} rows={4} onChange={(e) => onChange({ ...both, [l]: e.target.value })} className="field" />}
              </label>
            ))}
          </div>{help}
        </fieldset>
      );
    }
    case "area": return <div>{label}<textarea id={id} value={value as string} rows={4} onChange={(e) => onChange(e.target.value)} className="field" />{help}</div>;
    case "select": case "ref": {
      const options = field.type === "select" ? field.options : ([["", "Nenhum"], ...(choices[field.of] ?? [])] as [string, string][]);
      return <div>{label}<select id={id} value={value as string} onChange={(e) => onChange(e.target.value)} className="field max-w-md">{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select>{help}</div>;
    }
    case "multi": case "refs": {
      const options = field.type === "multi" ? field.options : (choices[field.of] ?? []);
      const list = value as string[];
      return <fieldset><legend className="mb-1 font-semibold">{field.label}</legend><div className="flex flex-wrap gap-x-5">{options.map(([v, name]) => <label key={v} className="flex min-h-9 items-center gap-2"><input type="checkbox" checked={list.includes(v)} onChange={(e) => onChange(e.target.checked ? [...list, v] : list.filter((x) => x !== v))} className="size-4" />{name}</label>)}{!options.length && <span className="quiet">Ainda não há nada para escolher.</span>}</div>{help}</fieldset>;
    }
    case "image": return <div><p className="mb-1 font-semibold">{field.label}</p><ImageField value={value as string} onChange={onChange} label={field.label} />{help}</div>;
    case "color": return <div>{label}<div className="flex items-center gap-2"><input type="color" value={/^#[0-9a-f]{6}$/i.test(value as string) ? (value as string) : "#111111"} onChange={(e) => onChange(e.target.value)} aria-label={`${field.label}: seletor`} className="size-10" /><input id={id} value={value as string} onChange={(e) => onChange(e.target.value)} className="field max-w-32" /></div>{help}</div>;
    case "date": return <div>{label}<input id={id} type="datetime-local" value={toLocal(value as string)} onChange={(e) => onChange(fromLocal(e.target.value))} className="field max-w-64" /><p className="quiet mt-1 text-sm">Hora de Maputo. {field.help}</p></div>;
    case "int": case "decimal": return <div>{label}<input id={id} type="number" step={field.type === "int" ? 1 : 0.1} value={value === null ? "" : (value as number)} onChange={(e) => onChange(e.target.value === "" ? (field.nullable ? null : "") : Number(e.target.value))} className="field max-w-48" />{help}</div>;
    case "strings": return <div>{label}<input id={id} value={draft} onChange={(e) => { setDraft(e.target.value); onChange(e.target.value.split(",").map((s) => s.trim()).filter(Boolean)); }} className="field" />{help}</div>;
    case "list": {
      const list = value as Doc[];
      const move = (i: number, step: number) => {
        const next = [...list];
        [next[i], next[i + step]] = [next[i + step], next[i]];
        onChange(next);
      };
      return (
        <fieldset className="border-t border-[#d9d6ce] pt-3"><legend className="font-semibold">{field.label}</legend>{help}
          <div className="flex flex-col gap-4">
            {list.map((item, i) => (
              <div key={i} className="border border-[#d9d6ce] bg-[#faf9f7] p-4">
                <div className="mb-3 flex flex-wrap gap-4"><strong className="mr-auto">{field.item} {i + 1}</strong>
                  {i > 0 && <button type="button" onClick={() => move(i, -1)} className="link">Subir</button>}
                  {i < list.length - 1 && <button type="button" onClick={() => move(i, 1)} className="link">Descer</button>}
                  <button type="button" onClick={() => onChange(list.filter((_, x) => x !== i))} className="link">Retirar</button>
                </div>
                <Fields fields={field.fields} doc={item} onChange={(d) => onChange(list.map((x, y) => (y === i ? d : x)))} choices={choices} />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => onChange([...list, blank(field.fields, field.defaults)])} className="btn btn-ghost mt-3">Juntar {field.item.toLowerCase()}</button>
        </fieldset>
      );
    }
    default: return <div>{label}<input id={id} value={value as string} onChange={(e) => onChange(e.target.value)} className="field" />{help}</div>;
  }
}

function Fields({ fields, doc, onChange, choices }: { fields: FieldDef[]; doc: Doc; onChange: (d: Doc) => void; choices: Choices }) {
  return <div className="flex flex-col gap-6">{fields.map((f) => <Input key={f.key} field={f} value={doc[f.key] ?? blank([f])[f.key]} onChange={(v) => onChange({ ...doc, [f.key]: v })} choices={choices} />)}</div>;
}

export function Editor({ kind, original, initial, fields, idLabel, choices, preview }: { kind: string; original: string; initial: Doc; fields: FieldDef[]; idLabel: string; choices: Choices; preview?: string }) {
  const router = useRouter();
  const [doc, setDoc] = useState(initial);
  const [id, setId] = useState(original);
  const [errors, setErrors] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "busy" | "saved">("idle");
  async function save() {
    setState("busy");
    const result = await saveContent(kind, original, id, JSON.stringify(doc)).catch(() => ({ errors: ["Não foi possível guardar. Verifica a ligação e a sessão."] }));
    setErrors(result.errors);
    setState(result.errors.length ? "idle" : "saved");
    if (!result.errors.length && !original) router.replace(`/admin/content/${kind}/${id}`);
    else if (!result.errors.length) router.refresh();
  }
  return (
    <div className="max-w-4xl pb-24">
      <div className="box flex flex-col gap-6">
        {kind !== "settings" && <label className="block"><span className="mb-1 block font-semibold">{idLabel}</span><input value={id} readOnly={Boolean(original)} onChange={(e) => setId(kind === "promo" ? e.target.value.toUpperCase() : e.target.value.toLowerCase())} className="field max-w-md read-only:bg-[#eeece6]" />{Boolean(original) && <span className="quiet text-sm">Não muda depois de criado.</span>}</label>}
        <Fields fields={fields} doc={doc} onChange={(d) => { setDoc(d); setState("idle"); }} choices={choices} />
      </div>
      <div className="sticky bottom-0 mt-4 border border-[#d9d6ce] bg-white p-4">
        {errors.length > 0 && <ul role="alert" className="mb-3 list-disc pl-5 font-semibold text-[#a3170f]">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <div className="flex flex-wrap items-center gap-4"><button type="button" onClick={() => void save()} disabled={state === "busy"} className="btn">{state === "busy" ? "A guardar…" : "Guardar"}</button><span role="status">{state === "saved" && "Guardado. Já está no site."}</span>{preview && <a href={preview} target="_blank" className="link ml-auto">Ver no site</a>}</div>
      </div>
    </div>
  );
}
