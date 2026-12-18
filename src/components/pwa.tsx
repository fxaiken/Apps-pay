"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Evento que o Chrome/Edge/Samsung Internet disparam quando o app pode ser instalado. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sem service worker o site continua funcionando normalmente.
    });
  }, []);
  return null;
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function InstallButton() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // O iPhone não tem botão de instalação automático: mostramos o passo a passo.
    const t = isIos() ? window.setTimeout(() => setMode("ios"), 0) : undefined;
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (t) window.clearTimeout(t);
    };
  }, []);

  if (mode === "hidden") return null;

  if (mode === "prompt" && deferred) {
    return (
      <Button
        size="lg"
        onClick={async () => {
          await deferred.prompt();
          const { outcome } = await deferred.userChoice;
          if (outcome === "accepted") setMode("hidden");
          setDeferred(null);
        }}
      >
        <Download /> Instalar app
      </Button>
    );
  }

  return (
    <div className="relative">
      <Button size="lg" onClick={() => setShowIosHelp((v) => !v)}>
        <Download /> Instalar app
      </Button>
      {showIosHelp && (
        <div className="absolute right-0 top-11 z-20 w-72 rounded-xl border bg-card p-4 text-sm shadow-lg" role="dialog" aria-label="Como instalar no iPhone">
          <button className="absolute right-2 top-2 text-muted-foreground" onClick={() => setShowIosHelp(false)} aria-label="Fechar">
            <X className="size-4" />
          </button>
          <p className="mb-2 font-medium">Instalar no iPhone ou iPad</p>
          <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
            <li>Abra este site no <b>Safari</b>.</li>
            <li>
              Toque em <Share className="inline size-4 align-text-bottom" /> <b>Compartilhar</b>.
            </li>
            <li>Escolha <b>Adicionar à Tela de Início</b> e toque em <b>Adicionar</b>.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
