"use client";

export default function SiteError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="pad flex min-h-[75dvh] flex-col items-start justify-center gap-6 py-20">
      <h1 className="wide wide-lg">Algo falhou. Something broke.</h1>
      <button type="button" onClick={reset} className="btn">Tentar de novo · Try again</button>
    </div>
  );
}
