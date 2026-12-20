"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createGame, HEAD_START, step, type Difficulty, type GameState } from "./engine";
import { MultiplayerGame } from "./multiplayer";
import { drawScene, type Scene } from "./render";
import { useControls } from "./use-controls";

type Screen = "menu" | "jogo" | "fim" | "amigos";

interface Hud {
  time: number;
  elapsed: number;
  energy: number;
  ping: number;
  score: number;
  charges: number;
  disguise: number;
  hidden: boolean;
  chased: boolean;
}

const DIFFS: { id: Difficulty; label: string; desc: string }[] = [
  { id: "facil", label: "Fácil", desc: "2 caçadores · radar a cada 30s" },
  { id: "normal", label: "Normal", desc: "3 caçadores · radar a cada 22s" },
  { id: "dificil", label: "Difícil", desc: "4 caçadores · radar a cada 15s" },
];

export function AppIcon({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden>
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c4dff" />
          <stop offset="1" stopColor="#3d5afe" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="24" fill="url(#sg)" />
      <circle cx="48" cy="48" r="30" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="3" />
      <circle cx="48" cy="48" r="18" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" />
      <path d="M48 48 L48 18 A30 30 0 0 1 74 33 Z" fill="#fff" fillOpacity=".35" />
      <path d="M36 62c0-10 5-18 12-18s12 8 12 18" fill="#fff" />
      <circle cx="48" cy="37" r="7" fill="#fff" />
      <rect x="38" y="35" width="20" height="5" rx="2.5" fill="#1a1a2e" />
    </svg>
  );
}

export function SumicoGame({ initialRoom }: { initialRoom?: string }) {
  const [screen, setScreen] = useState<Screen>(initialRoom ? "amigos" : "menu");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<{ status: GameState["status"]; score: number; time: number } | null>(null);
  const best = useSyncExternalStore(subscribeBest, readBest, () => 0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const controls = useControls();
  const { readInput, takeDisguise, stick } = controls;

  const start = useCallback(() => {
    gameRef.current = createGame(difficulty);
    setResult(null);
    setScreen("jogo");
  }, [difficulty]);

  // ciclo do jogo
  useEffect(() => {
    if (screen !== "jogo") return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;

    const loop = (now: number) => {
      const g = gameRef.current;
      if (!g) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      step(g, dt, readInput(), takeDisguise());
      drawScene(ctx, canvas, sceneOf(g), stick.current, now / 1000);

      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.1;
        setHud({
          time: Math.max(0, g.duration - g.t),
          elapsed: g.t,
          energy: g.player.energy,
          ping: g.nextPing,
          score: g.score,
          charges: g.player.charges,
          disguise: g.player.disguise,
          hidden: g.player.hidden,
          chased: g.hunters.some((h) => h.mode === "persegue"),
        });
      }

      if (g.status !== "jogando") {
        setResult({ status: g.status, score: g.score, time: g.t });
        saveBest(g.score);
        setScreen("fim");
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // readInput/takeDisguise só lêem refs: não precisam de reiniciar o ciclo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  if (screen === "menu") {
    return (
      <Menu
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        best={best}
        onPlay={start}
        onFriends={() => setScreen("amigos")}
      />
    );
  }

  if (screen === "amigos") {
    return <MultiplayerGame initialRoom={initialRoom} onExit={() => setScreen("menu")} />;
  }

  return (
    <div className="fixed inset-0 bg-[#0e0f13] text-white select-none touch-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        {...controls.canvasHandlers}
      />

      {hud && screen === "jogo" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
            <div className="rounded-2xl bg-black/55 px-4 py-2 backdrop-blur">
              <div className="text-xs text-white/60">Sobrevive</div>
              <div className="font-mono text-2xl font-semibold tabular-nums">{fmt(hud.time)}</div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1 pt-1">
              <div
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  hud.ping < 4 ? "bg-[#ff5252] text-white animate-pulse" : "bg-black/55 text-white/80"
                }`}
              >
                📡 Radar em {Math.ceil(hud.ping)}s
              </div>
              {hud.elapsed < HEAD_START && (
                <div className="rounded-full bg-[#a8c7fa] px-3 py-1 text-xs font-semibold text-[#062e6f]">
                  Esconde-te! Caçadores saem em {Math.ceil(HEAD_START - hud.elapsed)}s
                </div>
              )}
              {hud.chased && <div className="rounded-full bg-[#ff5252]/90 px-3 py-1 text-xs font-semibold">Estás a ser perseguido!</div>}
              {!hud.chased && hud.hidden && <div className="rounded-full bg-[#2e7d32]/90 px-3 py-1 text-xs">Escondido no arbusto</div>}
              {hud.disguise > 0 && <div className="rounded-full bg-[#7c4dff]/90 px-3 py-1 text-xs">Disfarce {hud.disguise.toFixed(1)}s</div>}
            </div>
            <div className="rounded-2xl bg-black/55 px-4 py-2 text-right backdrop-blur">
              <div className="text-xs text-white/60">Pontos</div>
              <div className="font-mono text-2xl font-semibold tabular-nums">{hud.score}</div>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 sm:p-4">
            <div className="pointer-events-none w-40 rounded-2xl bg-black/55 px-4 py-2 backdrop-blur">
              <div className="mb-1 text-xs text-white/60">Energia</div>
              <div className="h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full ${hud.energy < 30 ? "bg-[#ff5252]" : "bg-[#a8c7fa]"}`}
                  style={{ width: `${hud.energy}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              disabled={hud.charges === 0 || hud.disguise > 0}
              onPointerDown={(e) => {
                e.stopPropagation();
                controls.requestDisguise();
              }}
              className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[#7c4dff] text-xs font-semibold shadow-lg disabled:opacity-35"
            >
              <span className="text-xl">🎭</span>×{hud.charges}
            </button>
          </div>
        </>
      )}

      {screen === "fim" && result && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-[#1e1f24] p-6 text-center">
            <div className="mb-2 text-5xl">{result.status === "venceu" ? "🏆" : result.status === "apanhado" ? "🚨" : "🪫"}</div>
            <h2 className="text-2xl font-semibold">
              {result.status === "venceu" ? "Sumiste com sucesso!" : result.status === "apanhado" ? "Apanhado!" : "Ficaste sem energia"}
            </h2>
            <p className="mt-1 text-sm text-white/60">
              {result.status === "sem-energia" ? "Ficaste demasiado tempo fora da zona." : `Aguentaste ${fmt(result.time)}.`}
            </p>
            <div className="my-5 grid grid-cols-2 gap-3">
              <Stat label="Pontos" value={result.score} />
              <Stat label="Recorde" value={best} />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setScreen("menu")}
                className="h-12 flex-1 rounded-full border border-white/25 font-medium text-[#a8c7fa]"
              >
                Menu
              </button>
              <button type="button" onClick={start} className="h-12 flex-1 rounded-full bg-[#a8c7fa] font-medium text-[#062e6f]">
                Jogar de novo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3">
      <div className="text-xs text-white/50">{label}</div>
      <div className="font-mono text-2xl font-semibold">{value}</div>
    </div>
  );
}

function Menu({
  difficulty,
  setDifficulty,
  best,
  onPlay,
  onFriends,
}: {
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  best: number;
  onPlay: () => void;
  onFriends: () => void;
}) {
  return (
    <div className="min-h-full bg-[#121316] text-[#e3e3e3]">
      <div className="mx-auto max-w-xl px-5 py-8 sm:py-12">
        <div className="flex gap-5">
          <AppIcon size={104} />
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold leading-tight text-white sm:text-4xl">Sumiço: Caça na Cidade</h1>
            <div className="mt-1 font-medium text-[#a8c7fa]">Estúdio Independente</div>
            <div className="text-sm text-white/60">Grátis · sem anúncios</div>
          </div>
        </div>

        <div className="mt-6 flex items-center divide-x divide-white/10 text-center text-sm">
          <div className="flex-1">
            <div className="font-semibold text-white">{best}</div>
            <div className="text-xs text-white/50">recorde</div>
          </div>
          <div className="flex-1">
            <div className="font-semibold text-white">3 min</div>
            <div className="text-xs text-white/50">por partida</div>
          </div>
          <div className="flex-1">
            <div className="font-semibold text-white">1–10</div>
            <div className="text-xs text-white/50">jogadores</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onPlay}
          className="mt-6 h-12 w-full rounded-full bg-[#a8c7fa] text-lg font-medium text-[#062e6f] transition active:scale-[.98]"
        >
          Jogar
        </button>
        <button
          type="button"
          onClick={onFriends}
          className="mt-3 h-12 w-full rounded-full border border-white/25 text-lg font-medium text-[#a8c7fa] transition active:scale-[.98]"
        >
          Jogar com amigos
        </button>

        <h2 className="mt-9 text-xl font-semibold text-white">Dificuldade</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DIFFS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDifficulty(d.id)}
              className={`rounded-2xl border p-3 text-left transition ${
                difficulty === d.id ? "border-[#a8c7fa] bg-[#a8c7fa]/10" : "border-white/15"
              }`}
            >
              <div className="font-medium text-white">{d.label}</div>
              <div className="mt-1 text-xs leading-snug text-white/55">{d.desc}</div>
            </button>
          ))}
        </div>

        <h2 className="mt-9 text-xl font-semibold text-white">Como jogar</h2>
        <ul className="mt-3 space-y-3 text-sm leading-relaxed text-white/75">
          <li>🏃 <b className="text-white">Foge</b> pelas ruas: setas/WASD, ou arrasta o dedo no ecrã.</li>
          <li>📡 De tempos a tempos o <b className="text-white">radar</b> revela onde estás (com margem de erro) e os caçadores vão lá ver.</li>
          <li>🌳 Entra nos <b className="text-white">arbustos dos parques</b> para ficares invisível — a não ser que te encostem.</li>
          <li>🎭 O <b className="text-white">disfarce</b> (Espaço ou botão roxo) apaga-te do radar e da vista durante 6s.</li>
          <li>⭕ A <b className="text-white">zona segura encolhe</b>; fora dela perdes energia.</li>
          <li>🪙 Apanha moedas para pontos. Aguenta 3 minutos para vencer!</li>
        </ul>
      </div>
    </div>
  );
}

const BEST_KEY = "sumico-recorde";
function readBest() {
  return Number(localStorage.getItem(BEST_KEY) ?? 0);
}
function subscribeBest(cb: () => void) {
  window.addEventListener("sumico-recorde", cb);
  return () => window.removeEventListener("sumico-recorde", cb);
}
function saveBest(score: number) {
  if (score > readBest()) {
    localStorage.setItem(BEST_KEY, String(score));
    window.dispatchEvent(new Event("sumico-recorde"));
  }
}

function fmt(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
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
