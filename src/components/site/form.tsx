"use client";

import { useActionState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface FormState {
  ok?: string;
  error?: string;
}

export type FormAction = (state: FormState, data: FormData) => Promise<FormState>;

/** Formulário ligado a uma ação do servidor, com mensagem de resultado anunciada a leitores de ecrã. */
export function ActionForm({ action, submit, children, className, ghost, hideOnOk, confirm }: { action: FormAction; submit: string; children?: ReactNode; className?: string; ghost?: boolean; hideOnOk?: boolean; confirm?: string }) {
  const [state, run, pending] = useActionState(action, {});
  if (hideOnOk && state.ok) return <p role="status" className="lead">{state.ok}</p>;
  return (
    <form action={run} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }} className={cn("flex flex-col gap-5", className)}>
      {children}
      <div>
        <button type="submit" disabled={pending} data-busy={pending} className={cn("btn", ghost && "btn-ghost")}>{submit}</button>
        <p role="status" className="mt-2 min-h-6">{state.error ? <strong>{state.error}</strong> : state.ok}</p>
      </div>
    </form>
  );
}

export function Field({ label, name, className, optional, ...props }: { label: string; name: string; optional?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("block", className)}>
      <span className="text-sm">{label}{optional && <span className="quiet"> ({optional})</span>}</span>
      <input name={name} className="field" {...props} />
    </label>
  );
}
