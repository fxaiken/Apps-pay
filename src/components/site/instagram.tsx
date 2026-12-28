"use client";

import { useState } from "react";
import { useSite } from "./state";

/** O Instagram não deixa abrir uma conversa já escrita: copia-se a mensagem e abre-se o perfil. */
export function InstagramStep({ message, profile }: { message: string; profile: string }) {
  const { t } = useSite();
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = () => navigator.clipboard?.writeText(message).then(() => setCopied(true), () => setCopied(false)) ?? setCopied(false);
  return (
    <div className="w-full max-w-xl">
      <p className="line border p-5 whitespace-pre-line select-all">{message}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a href={profile} target="_blank" rel="noopener noreferrer" onClick={() => void copy()} className="btn">{t("Copiar e abrir o Instagram", "Copy and open Instagram")}</a>
        <button type="button" onClick={() => void copy()} className="link min-h-11">{t("Só copiar", "Just copy")}</button>
      </div>
      <p role="status" className="mt-2 min-h-6 text-sm">
        {copied === true && t("Mensagem copiada. Cola-a na conversa.", "Message copied. Paste it in the chat.")}
        {copied === false && t("Não deu para copiar. Seleciona o texto e copia-o à mão.", "Couldn’t copy. Select the text and copy it by hand.")}
      </p>
    </div>
  );
}
