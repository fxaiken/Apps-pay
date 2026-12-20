import { useEffect, useState } from "react";
import { diagnose, type Diagnosis } from "./net";

/** Ecrã "Testar ligação": diz se este telemóvel consegue jogar online. */
export function Diagnostic({ onExit }: { onExit: () => void }) {
  const [res, setRes] = useState<Diagnosis | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    diagnose().then((r) => {
      // aparece no registo do sistema (usado pelo teste automático no simulador de iPhone)
      console.log(`SUMICO-DIAG ${JSON.stringify(r)}`);
      if (alive) setRes(r);
    });
    return () => {
      alive = false;
    };
  }, [run]);

  const ok = res && !res.error && res.roundTripMs !== null;
  return (
    <div className="screen">
      <button type="button" className="link back" onClick={onExit}>
        ← Voltar
      </button>
      <h1>Testar ligação</h1>
      <p className="muted">Verifica se este telemóvel consegue jogar online (sem servidor, pelos brokers públicos).</p>
      {!res ? (
        <p className="diag-line" id="diag-estado">⏳ A testar…</p>
      ) : (
        <div className="stats diag" id="diag-estado" data-ok={ok ? "sim" : "nao"}>
          <div>
            <span className="muted tiny">Resultado</span>
            <b>{ok ? "✅ Pronto para jogar" : "❌ Sem ligação"}</b>
          </div>
          <div>
            <span className="muted tiny">Ida e volta</span>
            <b>{res.roundTripMs !== null ? `${res.roundTripMs} ms` : "—"}</b>
          </div>
          <div>
            <span className="muted tiny">Brokers ligados</span>
            <b>
              {res.brokers}/{res.total}
            </b>
          </div>
          <div>
            <span className="muted tiny">Cifra</span>
            <b>{res.crypto === "sistema" ? "do sistema" : res.crypto === "javascript" ? "JavaScript" : "?"}</b>
          </div>
        </div>
      )}
      {res?.error && <p className="error">{res.error}</p>}
      <button
        type="button"
        className="btn outline"
        disabled={!res}
        onClick={() => {
          setRes(null);
          setRun((n) => n + 1);
        }}
      >
        Testar outra vez
      </button>
    </div>
  );
}
