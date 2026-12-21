import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";

const APK = "https://github.com/fxaiken/Apps-pay/releases/download/sumico-android/sumico.apk";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

/** Só na versão web: como instalar no ecrã principal, e a app Android para quem a quiser. */
export function WebInstallHint() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [closed, setClosed] = useState(() => {
    try {
      return localStorage.getItem("sumico-dica-instalar") === "fechada";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    addEventListener("beforeinstallprompt", h);
    return () => removeEventListener("beforeinstallprompt", h);
  }, []);

  const standalone =
    matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (Capacitor.isNativePlatform() || standalone || closed) return null;

  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem("sumico-dica-instalar", "fechada");
    } catch {
      /* sem armazenamento */
    }
  };

  return (
    <div className="install-hint">
      <button type="button" className="close" onClick={close} aria-label="Fechar">
        ✕
      </button>
      {ios ? (
        <p>
          <b>Instala no iPhone:</b> no Safari, toca em <b>Partilhar</b> (□↑) e depois em <b>Adicionar ao ecrã principal</b>. Fica
          como uma app e abre sem internet.
        </p>
      ) : (
        <p>
          <b>Instala como app:</b> fica no ecrã principal e abre sem internet.
          {prompt && (
            <button type="button" className="btn primary small" onClick={() => prompt.prompt().then(close).catch(() => {})}>
              Instalar
            </button>
          )}
        </p>
      )}
      {!ios && (
        <p className="muted tiny">
          {android ? "Tens Android? " : "Para Android: "}
          <a href={APK}>descarrega a app</a> — continua a dar GPS com o ecrã desligado.
        </p>
      )}
      <p className="muted tiny">Na versão web, mantém o ecrã ligado durante a partida (o GPS do browser pára com o ecrã desligado).</p>
    </div>
  );
}
