"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createGame, HEAD_START, RADII, step, WORLD, type Difficulty, type GameState, type Vec } from "./engine";

type Screen = "menu" | "jogo" | "fim";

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

export function SumicoGame() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [hud, setHud] = useState<Hud | null>(null);
  const [result, setResult] = useState<{ status: GameState["status"]; score: number; time: number } | null>(null);
  const best = useSyncExternalStore(subscribeBest, readBest, () => 0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const keys = useRef(new Set<string>());
  const stick = useRef<{ origin: Vec; cur: Vec; id: number } | null>(null);
  const disguiseReq = useRef(false);

  const start = useCallback(() => {
    gameRef.current = createGame(difficulty);
    setResult(null);
    setScreen("jogo");
  }, [difficulty]);

  // teclado
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.key.toLowerCase());
      if (e.key === " ") {
        disguiseReq.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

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

      const k = keys.current;
      const input: Vec = {
        x: (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0),
        y: (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0),
      };
      if (stick.current) {
        const s = stick.current;
        input.x = (s.cur.x - s.origin.x) / 50;
        input.y = (s.cur.y - s.origin.y) / 50;
      }
      step(g, dt, input, disguiseReq.current);
      disguiseReq.current = false;
      draw(ctx, canvas, g, stick.current, now / 1000);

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
  }, [screen]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    stick.current = { origin: p, cur: p, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stick.current?.id === e.pointerId) stick.current.cur = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stick.current?.id === e.pointerId) stick.current = null;
  };

  if (screen === "menu") {
    return (
      <Menu
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        best={best}
        onPlay={start}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0e0f13] text-white select-none touch-none">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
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
                disguiseReq.current = true;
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
}: {
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  best: number;
  onPlay: () => void;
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
            <div className="font-semibold text-white">1 jogador</div>
            <div className="text-xs text-white/50">contra a IA</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onPlay}
          className="mt-6 h-12 w-full rounded-full bg-[#a8c7fa] text-lg font-medium text-[#062e6f] transition active:scale-[.98]"
        >
          Jogar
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

function draw(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  g: GameState,
  stick: { origin: Vec; cur: Vec } | null,
  time: number,
) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const zoom = Math.max(0.75, Math.min(1.4, Math.min(w, h) / 520));
  const p = g.player;
  const camX = Math.max(w / 2 / zoom, Math.min(WORLD - w / 2 / zoom, p.x));
  const camY = Math.max(h / 2 / zoom, Math.min(WORLD - h / 2 / zoom, p.y));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0e0f13";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // ruas
  ctx.fillStyle = "#2a2d35";
  ctx.fillRect(0, 0, WORLD, WORLD);
  ctx.strokeStyle = "rgba(255,255,255,.08)";
  ctx.setLineDash([14, 14]);
  ctx.lineWidth = 2;
  for (let k = 0; k <= WORLD; k += 200) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, WORLD);
    ctx.moveTo(0, k);
    ctx.lineTo(WORLD, k);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // parques e arbustos
  for (const pk of g.parks) {
    ctx.fillStyle = "#1d3b2a";
    roundRect(ctx, pk.x, pk.y, pk.w, pk.h, 10);
    ctx.fill();
  }
  for (const b of g.bushes) {
    ctx.fillStyle = "#2e6b40";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3c8752";
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // prédios
  for (const b of g.buildings) {
    ctx.fillStyle = "#1a1c22";
    roundRect(ctx, b.x + 4, b.y + 6, b.w, b.h, 6);
    ctx.fill();
    ctx.fillStyle = "#3b404c";
    roundRect(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.fillStyle = "#454b59";
    roundRect(ctx, b.x + 10, b.y + 10, b.w - 20, b.h - 20, 4);
    ctx.fill();
  }

  // itens
  for (const it of g.items) {
    if (it.taken) continue;
    const bob = Math.sin(time * 4 + it.x) * 2;
    if (it.kind === "moeda") {
      ctx.fillStyle = "#ffca28";
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#b388ff";
      ctx.beginPath();
      ctx.moveTo(it.x, it.y - 9 + bob);
      ctx.lineTo(it.x + 8, it.y + bob);
      ctx.lineTo(it.x, it.y + 9 + bob);
      ctx.lineTo(it.x - 8, it.y + bob);
      ctx.closePath();
      ctx.fill();
    }
  }

  // caçadores e área de visão
  for (const hn of g.hunters) {
    ctx.fillStyle = hn.mode === "persegue" ? "rgba(255,82,82,.16)" : "rgba(255,82,82,.07)";
    ctx.beginPath();
    ctx.arc(hn.x, hn.y, g.visionRange, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const hn of g.hunters) {
    ctx.fillStyle = "#ff5252";
    ctx.beginPath();
    ctx.arc(hn.x, hn.y, RADII.HUNTER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hn.mode === "persegue" ? "!" : hn.mode === "investiga" ? "?" : "", hn.x, hn.y + 1);
  }

  // pulso do radar
  if (g.pingFx) {
    const a = g.pingFx.age;
    ctx.strokeStyle = `rgba(255,82,82,${Math.max(0, 1 - a / 2.5)})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(g.pingFx.x, g.pingFx.y, ((a * 120 + i * 40) % 160) + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // jogador
  const alpha = p.disguise > 0 ? 0.45 : p.hidden ? 0.6 : 1;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(168,199,250,.25)";
  ctx.beginPath();
  ctx.arc(p.x, p.y, RADII.PLAYER_R + 6 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.disguise > 0 ? "#b388ff" : "#a8c7fa";
  ctx.beginPath();
  ctx.arc(p.x, p.y, RADII.PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#062e6f";
  ctx.fillRect(p.x - 6, p.y - 3, 12, 4);
  ctx.globalAlpha = 1;

  // zona segura: escurece o exterior
  ctx.fillStyle = "rgba(120,0,40,.32)";
  ctx.beginPath();
  ctx.rect(-50, -50, WORLD + 100, WORLD + 100);
  ctx.arc(g.zone.cx, g.zone.cy, g.zone.r, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(g.zone.cx, g.zone.cy, g.zone.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // seta para o centro da zona quando estás fora
  const dz = Math.hypot(p.x - g.zone.cx, p.y - g.zone.cy);
  if (dz > g.zone.r) {
    const ang = Math.atan2(g.zone.cy - p.y, g.zone.cx - p.x);
    const sx = w / 2 + (p.x - camX) * zoom;
    const sy = h / 2 + (p.y - camY) * zoom;
    ctx.save();
    ctx.translate(sx + Math.cos(ang) * 40, sy + Math.sin(ang) * 40);
    ctx.rotate(ang);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // minimapa
  const mm = Math.min(120, w * 0.28);
  const mx = w - mm - 12;
  const my = 84;
  const s = mm / WORLD;
  ctx.fillStyle = "rgba(0,0,0,.55)";
  roundRect(ctx, mx - 4, my - 4, mm + 8, mm + 8, 8);
  ctx.fill();
  ctx.fillStyle = "#3b404c";
  for (const b of g.buildings) ctx.fillRect(mx + b.x * s, my + b.y * s, b.w * s, b.h * s);
  ctx.fillStyle = "#1d3b2a";
  for (const pk of g.parks) ctx.fillRect(mx + pk.x * s, my + pk.y * s, pk.w * s, pk.h * s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, mm, mm);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(mx + g.zone.cx * s, my + g.zone.cy * s, g.zone.r * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#a8c7fa";
  ctx.beginPath();
  ctx.arc(mx + p.x * s, my + p.y * s, 3, 0, Math.PI * 2);
  ctx.fill();

  // joystick virtual
  if (stick) {
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stick.origin.x, stick.origin.y, 50, 0, Math.PI * 2);
    ctx.stroke();
    const dx = stick.cur.x - stick.origin.x;
    const dy = stick.cur.y - stick.origin.y;
    const l = Math.min(50, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath();
    ctx.arc(stick.origin.x + Math.cos(a) * l, stick.origin.y + Math.sin(a) * l, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
