"use client";

export default function PanelError({ reset }: { reset: () => void }) {
  return <div className="box"><h1>Não foi possível abrir</h1><p className="my-3">Podes não ter permissão para esta área, ou a base de dados não respondeu.</p><button type="button" onClick={reset} className="btn">Tentar de novo</button></div>;
}
