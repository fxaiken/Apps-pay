"use client";

import { useState } from "react";
import { money } from "@/lib/store/i18n";
import { cn } from "@/lib/utils";
import { track, useSite } from "./state";

interface InstagramBuyProps {
  lines: { name: string; color: string; size: string; qty: number }[];
  total: number;
  promo?: string;
  label: string;
  /** Devolve false para não sair da página, por exemplo sem tamanho escolhido. */
  ready?: () => boolean;
  className?: string;
}

/** Leva o pedido para o Instagram. Como ele não aceita conversas já escritas, a mensagem segue copiada. */
export function InstagramBuy({ lines, total, promo, label, ready, className }: InstagramBuyProps) {
  const { t, lang, instagram } = useSite();
  const [copied, setCopied] = useState<boolean | null>(null);
  const name = instagram.split("/").filter(Boolean).pop();
  const message = [
    t("Olá! Quero comprar:", "Hi! I’d like to buy:"),
    ...lines.map((l) => `${l.qty} × ${[l.name, l.color, l.size].filter(Boolean).join(", ")}`),
    ...(promo ? [`${t("Código", "Code")}: ${promo}`] : []),
    `Total: ${money(total, lang)} (${t("sem portes", "shipping not included")})`,
  ].join("\n");

  function open(event: React.MouseEvent) {
    if (ready && !ready()) return event.preventDefault();
    track("checkout");
    if (!navigator.clipboard) return setCopied(false);
    navigator.clipboard.writeText(message).then(() => setCopied(true), () => setCopied(false));
  }

  return (
    <div>
      <a href={instagram} target="_blank" rel="noopener noreferrer" onClick={open} className={cn("btn w-full", className)}>{label}</a>
      <p role="status" className="mt-2 text-sm">
        {copied === null ? t(`Abre o Instagram com o pedido copiado. É só colar na conversa com @${name}.`, `Opens Instagram with your order copied. Just paste it in a chat with @${name}.`)
          : copied ? <strong>{t(`Pedido copiado. Cola-o na conversa com @${name}.`, `Order copied. Paste it in your chat with @${name}.`)}</strong>
            : t(`Copia este pedido e envia-o a @${name}:`, `Copy this order and send it to @${name}:`)}
      </p>
      {copied === false && <p className="line mt-2 border p-3 text-sm whitespace-pre-line select-all">{message}</p>}
    </div>
  );
}
