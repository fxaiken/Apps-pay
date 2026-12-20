import { useEffect, useRef, useState } from "react";
import { createGame, HEAD_START, step, type Difficulty, type GameState, type Vec } from "@game/engine";
import { drawScene, type Scene, type Stick } from "@game/render";
import { vibrate } from "./location";
import { Hider, Hunter } from "./characters";
import { Confetti, fmt } from "./logo";

const BEST_KEY = "sumico-cidade-recorde";
const DIFFS: { id: Difficulty; label: string; desc: string }[] = [
  { id: "facil", label: "Fácil", desc: "2 caçadores" },
  { id: "normal", label: "Normal", desc: "3 caçadores" },
  { id: "dificil", label: "Difícil", desc: "4 caçadores" },
];

interface Hud {
  left: number;
  elapsed: number;
  ping: number;
  score: number;
  energy: number;
  charges: number;
  disguise: number;
  hidden: boolean;
  chased: boolean;
}

function sceneOf(g: GameState): Scene {
  return {
    city: g,
    items: g.items,
    zone: g.zone,
    visionRange: g.visionRange,
    me: { x: g.player.x, y: g.player.y, role: "fugitivo", disguised: g.player.disguise > 0, hidden: g.player.hidden },
    actors: g.hunters.map((h) => ({
      x: h.x,
      y: h.y,
      role: "cacador",
      label: h.mode === "persegue" ? "!" : h.mode === "investiga" ? "?" : "",
      alert: h.mode === "persegue",
    })),
    pingFx: g.pingFx,
    showHunterVision: true,
  };
}

/** Jogo rápido na cidade, totalmente offline: foges de caçadores com IA num mapa desenhado. */
export function CityGame({ onExit }: { onExit: () => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [playing, setPlaying] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<GameState | null>(null);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) ?? 0));

  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<GameState | null>(null);
  const stick = useRef<(Stick & { id: number }) | null>(null);
  const disguise = useRef(false);

  const start = () => {
    game.current = createGame(difficulty);
    setResult(null);
    setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let raf = 0;
    let last = performance.now();
    let hudT = 0;
    let wasChased = false;
    const loop = (now: number) => {
      const g = game.current;
      if (!g) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stick.current;
      const input: Vec = st ? { x: (st.cur.x - st.origin.x) / 50, y: (st.cur.y - st.origin.y) / 50 } : { x: 0, y: 0 };
      step(g, dt, input, disguise.current);
      disguise.current = false;
      drawScene(ctx, c, sceneOf(g), st, now / 1000);
      const chased = g.hunters.some((h) => h.mode === "persegue");
      if (chased && !wasChased) vibrate(200);
      wasChased = chased;
      hudT -= dt;
      if (hudT <= 0) {
        hudT = 0.1;
        setHud({
          left: g.duration - g.t,
          elapsed: g.t,
          ping: g.nextPing,
          score: g.score,
          energy: g.player.energy,
          charges: g.player.charges,
          disguise: g.player.disguise,
          hidden: g.player.hidden,
          chased,
        });
      }
      if (g.status !== "jogando") {
        vibrate(g.status === "venceu" ? [100, 80, 100] : 600);
        if (g.score > Number(localStorage.getItem(BEST_KEY) ?? 0)) {
          localStorage.setItem(BEST_KEY, String(g.score));
          setBest(g.score);
        }
        setResult(g);
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  if (!playing && !result) {
    return (
      <div className="screen">
        <button type="button" className="link back" onClick={onExit}>
          ← Menu
        </button>
        <h1>Jogo rápido</h1>
        <p className="muted">Uma cidade desenhada no ecrã, sem GPS nem internet. Arrasta o dedo para fugir dos caçadores durante 3 minutos.</p>
        <div className="choice">
          <div className="label">Dificuldade</div>
          <div className="chips">
            {DIFFS.map((d) => (
              <button key={d.id} type="button" className={d.id === difficulty ? "active" : ""} onClick={() => setDifficulty(d.id)}>
                {d.label}
                <span className="block tiny muted">{d.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="btn primary" onClick={start}>
          Jogar
        </button>
        {best > 0 && <p className="muted tiny center-text">Recorde: {best} pontos</p>}
        <div className="howto">
          <p>📡 O radar revela onde estás de tempos a tempos — os caçadores vão lá ver.</p>
          <p>🌳 Nos arbustos dos parques ficas invisível. 🎭 O disfarce apaga-te durante 6 s.</p>
          <p>⭕ A zona encolhe e fora dela perdes energia. 🪙 Apanha moedas para pontos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="game">
      <canvas
        ref={canvas}
        className="map"
        style={{ width: "100%", height: "100%", touchAction: "none" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = { x: e.clientX, y: e.clientY };
          stick.current = { origin: p, cur: p, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          if (stick.current?.id === e.pointerId) stick.current.cur = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (stick.current = null)}
        onPointerCancel={() => (stick.current = null)}
      />
      {hud && playing && (
        <>
          <div className="hud-top">
            <div className="card">
              <div className="tiny muted">Sobrevive</div>
              <div className="big">{fmt(hud.left)}</div>
            </div>
            <div className="mid">
              {hud.elapsed < HEAD_START ? (
                <div className="chip light">Esconde-te! Caçadores saem em {Math.ceil(HEAD_START - hud.elapsed)}s</div>
              ) : (
                <div className={`chip ${hud.ping < 4 ? "hot" : ""}`}>📡 Radar em {Math.ceil(hud.ping)}s</div>
              )}
              {hud.chased && <div className="chip hot">Estás a ser perseguido!</div>}
              {!hud.chased && hud.hidden && <div className="chip">🌳 Escondido</div>}
              {hud.disguise > 0 && <div className="chip">🎭 {hud.disguise.toFixed(1)}s</div>}
            </div>
            <div className="card right">
              <div className="tiny muted">Pontos</div>
              <div className="big">{hud.score}</div>
            </div>
          </div>
          <div className="hud-bottom row">
            <div className="card grow">
              <div className="tiny muted">Energia</div>
              <div className="bar">
                <div style={{ width: `${hud.energy}%`, background: hud.energy < 30 ? "#ff5252" : "#a8c7fa" }} />
              </div>
            </div>
            <button
              type="button"
              className="fab-inline"
              disabled={hud.charges === 0 || hud.disguise > 0}
              onPointerDown={(e) => {
                e.stopPropagation();
                disguise.current = true;
              }}
            >
              🎭×{hud.charges}
            </button>
            <button type="button" className="fab-inline dark" onClick={() => { game.current = null; setPlaying(false); setResult(null); }}>
              ✕
            </button>
          </div>
        </>
      )}
      {result && (
        <div className="overlay">
          {result.status === "venceu" && <Confetti />}
          <div className={`sheet ${result.status === "venceu" ? "win" : ""}`}>
            {result.status === "venceu" ? <Hider className="char" size={110} /> : <Hunter className="char" size={110} />}
            <h2>{result.status === "venceu" ? "Sumiste com sucesso!" : result.status === "apanhado" ? "Apanhado!" : "Ficaste sem energia"}</h2>
            <div className="stats">
              <div>
                <span className="muted tiny">Pontos</span>
                <b>{result.score}</b>
              </div>
              <div>
                <span className="muted tiny">Recorde</span>
                <b>{best}</b>
              </div>
            </div>
            <div className="row">
              <button type="button" className="btn outline" onClick={onExit}>
                Menu
              </button>
              <button type="button" className="btn primary" onClick={start}>
                Outra vez
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
