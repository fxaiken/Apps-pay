"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_SETTINGS,
  DURATIONS,
  MP,
  PING_OPTIONS,
  pingIndex,
  type ApiRequest,
  type MyState,
  type RoomSettings,
  type Session,
  type SyncResponse,
} from "@/lib/sumico/protocol";
import { createCity, inBush, moveActor, WORLD, zoneRadius, type Item, type Vec } from "./engine";
import { drawScene, type SceneActor } from "./render";
import { useControls } from "./use-controls";

async function api<T>(body: ApiRequest): Promise<T> {
  const res = await fetch("/api/sumico", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Erro de ligação."), { status: res.status });
  return data;
}

interface Local {
  gameId: number;
  city: ReturnType<typeof createCity>;
  items: Item[];
  x: number;
  y: number;
  energy: number;
  energyOut: boolean;
  disguise: number;
  charges: number;
  hidden: boolean;
  coins: number;
  lastPing: number;
  pingFx: { x: number; y: number; age: number } | null;
  shown: Map<string, Vec>;
}

interface Hud {
  t: number;
  energy: number;
  charges: number;
  disguise: number;
  hidden: boolean;
  coins: number;
  nextPing: number;
  toast: string;
}

const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

export function MultiplayerGame({ initialRoom, onExit }: { initialRoom?: string; onExit: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [room, setRoom] = useState<SyncResponse | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState((initialRoom ?? "").toUpperCase().slice(0, 4));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unstable, setUnstable] = useState(false);
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_SETTINGS);
  const [hud, setHud] = useState<Hud | null>(null);
  const [copied, setCopied] = useState(false);

  const roomRef = useRef<SyncResponse | null>(null);
  const offsetRef = useRef(0);
  const localRef = useRef<Local | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useControls();
  const { readInput, takeDisguise, stick } = controls;

  const phase = room?.phase;
  const inGameView = phase === "jogo" || phase === "fim";

  // ------------------------------------------------------------ sincronização
  useEffect(() => {
    if (!session) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      const r = roomRef.current;
      const l = localRef.current;
      let state: MyState | undefined;
      if (r?.phase === "jogo" && l && l.gameId === r.gameId) {
        state = {
          game: l.gameId,
          x: l.x,
          y: l.y,
          hidden: l.hidden,
          disguised: l.disguise > 0,
          energyOut: l.energyOut,
          coins: l.coins,
        };
      }
      const t0 = Date.now();
      try {
        const res = await api<SyncResponse>({ action: "sync", ...session, state });
        const t1 = Date.now();
        // relógio do servidor (média móvel para suavizar a latência)
        const offset = res.now - (t0 + t1) / 2;
        offsetRef.current = roomRef.current ? offsetRef.current * 0.8 + offset * 0.2 : offset;
        roomRef.current = res;
        if (alive) {
          setRoom(res);
          setUnstable(false);
        }
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (status === 401 || status === 404) {
          if (alive) {
            setError((err as Error).message);
            setSession(null);
            setRoom(null);
            roomRef.current = null;
          }
          return;
        }
        if (alive) setUnstable(true);
      }
      if (!alive) return;
      const playing = roomRef.current?.phase === "jogo";
      timer = setTimeout(tick, playing ? MP.pollMs : 1000);
    };
    tick();

    const leave = () => {
      navigator.sendBeacon?.("/api/sumico", new Blob([JSON.stringify({ action: "sair", ...session })], { type: "application/json" }));
    };
    window.addEventListener("pagehide", leave);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
    };
  }, [session]);

  // ------------------------------------------------------------ ciclo do jogo
  useEffect(() => {
    if (!inGameView) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;
    let toast = "";
    let toastUntil = 0;

    const loop = (nowMs: number) => {
      raf = requestAnimationFrame(loop);
      const r = roomRef.current;
      if (!r || r.gameId === 0) return;
      const dt = Math.min(0.05, (nowMs - last) / 1000);
      last = nowMs;

      // estado local de uma ronda nova
      let l = localRef.current;
      if (!l || l.gameId !== r.gameId) {
        const city = createCity(r.seed);
        l = {
          gameId: r.gameId,
          city,
          items: city.items.map((i) => ({ ...i })),
          x: city.zoneCenter.x,
          y: city.zoneCenter.y,
          energy: 100,
          energyOut: false,
          disguise: 0,
          charges: 1,
          hidden: false,
          coins: 0,
          lastPing: 0,
          pingFx: null,
          shown: new Map(),
        };
        localRef.current = l;
      }

      const elapsedMs = Date.now() + offsetRef.current - r.startAt;
      const t = elapsedMs / 1000;
      const running = r.phase === "jogo" && t >= 0;
      const role = r.me.role;
      const aliveMe = r.me.status === "vivo";
      const input = readInput();
      const wantsDisguise = takeDisguise();

      if (running && aliveMe && role === "fugitivo" && !l.energyOut) {
        moveActor(l.city, l, input, MP.hiderSpeed, dt);
        if (wantsDisguise && l.charges > 0 && l.disguise <= 0) {
          l.charges--;
          l.disguise = 6;
        }
        l.disguise = Math.max(0, l.disguise - dt);
        l.hidden = inBush(l.city, l);
        for (const it of l.items) {
          if (!it.taken && Math.hypot(it.x - l.x, it.y - l.y) < 18) {
            it.taken = true;
            if (it.kind === "moeda") l.coins++;
            else l.charges++;
          }
        }
        const zr = zoneRadius(t, r.settings.duration);
        const outside = Math.hypot(l.x - l.city.zoneCenter.x, l.y - l.city.zoneCenter.y) > zr;
        l.energy = Math.max(0, Math.min(100, l.energy + (outside ? -9 : 2) * dt));
        if (l.energy <= 0) l.energyOut = true;

        // radar: aviso a quem foi revelado
        const idx = pingIndex(elapsedMs, r.settings.pingEvery);
        if (idx > l.lastPing) {
          l.lastPing = idx;
          if (l.disguise > 0) {
            toast = "🎭 O disfarce escondeu-te do radar";
          } else {
            toast = "📡 O radar revelou a tua zona!";
            l.pingFx = { x: l.x, y: l.y, age: 0 };
          }
          toastUntil = nowMs + 2500;
        }
      } else if (running && aliveMe && role === "cacador" && t >= MP.headStart) {
        moveActor(l.city, l, input, MP.hunterSpeed, dt, 12);
        const idx = pingIndex(elapsedMs, r.settings.pingEvery);
        if (idx > l.lastPing) {
          l.lastPing = idx;
          toast = "📡 Radar! Os fugitivos foram localizados";
          toastUntil = nowMs + 2500;
        }
      } else if (role === "espectador" || !aliveMe || r.phase === "fim") {
        // câmara livre para quem está a ver
        const len = Math.hypot(input.x, input.y);
        if (len > 0.05) {
          l.x = Math.max(0, Math.min(WORLD, l.x + (input.x / Math.max(1, len)) * 320 * dt));
          l.y = Math.max(0, Math.min(WORLD, l.y + (input.y / Math.max(1, len)) * 320 * dt));
        }
      }
      if (l.pingFx) {
        l.pingFx.age += dt;
        if (l.pingFx.age > 2.5) l.pingFx = null;
      }

      // outras personagens, suavizadas entre actualizações
      const k = 1 - Math.exp(-dt * 12);
      const actors: SceneActor[] = r.seen.map((a) => {
        if (a.kind === "radar") return { x: a.x, y: a.y, role: a.role === "cacador" ? "cacador" : "fugitivo", name: a.name, ghost: true };
        const prev = l.shown.get(a.id) ?? { x: a.x, y: a.y };
        const pos = { x: prev.x + (a.x - prev.x) * k, y: prev.y + (a.y - prev.y) * k };
        l.shown.set(a.id, pos);
        return { ...pos, role: a.role === "cacador" ? "cacador" : "fugitivo", name: a.name };
      });

      const meRole = role === "espectador" || (!aliveMe && r.phase === "jogo") ? "espectador" : role;
      drawScene(
        ctx,
        canvas,
        {
          city: l.city,
          items: role === "fugitivo" ? l.items : [],
          zone: { cx: l.city.zoneCenter.x, cy: l.city.zoneCenter.y, r: zoneRadius(Math.max(0, t), r.settings.duration) },
          visionRange: MP.vision,
          me: { x: l.x, y: l.y, role: meRole, disguised: l.disguise > 0, hidden: l.hidden },
          actors,
          pingFx: l.pingFx,
          showHunterVision: role !== "cacador",
        },
        stick.current,
        nowMs / 1000,
      );

      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.1;
        const nextPingAt = MP.headStart + (pingIndex(elapsedMs, r.settings.pingEvery) + 1) * r.settings.pingEvery;
        setHud({
          t,
          energy: l.energy,
          charges: l.charges,
          disguise: l.disguise,
          hidden: l.hidden,
          coins: l.coins,
          nextPing: nextPingAt - t,
          toast: nowMs < toastUntil ? toast : "",
        });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // readInput/takeDisguise/stick são refs estáveis
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inGameView]);

  // ------------------------------------------------------------ acções
  const enter = async (action: "criar" | "entrar") => {
    setError("");
    setBusy(true);
    try {
      const s =
        action === "criar"
          ? await api<Session>({ action, name })
          : await api<Session>({ action, name, code: code.trim().toUpperCase() });
      localRef.current = null;
      setSession(s);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!session) return;
    setError("");
    setBusy(true);
    try {
      await api({ action: "iniciar", ...session, settings });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const exit = () => {
    if (session) api({ action: "sair", ...session }).catch(() => {});
    setSession(null);
    setRoom(null);
    roomRef.current = null;
    onExit();
  };

  const share = async () => {
    if (!room) return;
    const url = `${window.location.origin}/sumico?sala=${room.code}`;
    const text = `Entra na minha sala do Sumiço: ${room.code}`;
    try {
      if (navigator.share) await navigator.share({ title: "Sumiço", text, url });
      else {
        await navigator.clipboard.writeText(`${text} — ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // partilha cancelada
    }
  };

  // ------------------------------------------------------------ ecrãs
  if (!session || !room) {
    return (
      <Shell onBack={exit}>
        <h1 className="text-3xl font-semibold text-white">Jogar com amigos</h1>
        <p className="mt-2 text-sm text-white/60">
          Cria uma sala e partilha o código, ou entra com o código de um amigo. Cada um joga no seu telemóvel ou computador.
        </p>

        <label className="mt-8 block text-sm text-white/70" htmlFor="sumico-nome">
          O teu nome
        </label>
        <input
          id="sumico-nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={16}
          placeholder="Ex.: Rita"
          className="mt-2 h-12 w-full rounded-2xl border border-white/15 bg-white/5 px-4 text-white outline-none focus:border-[#a8c7fa]"
        />

        <button
          type="button"
          disabled={busy || !name.trim() || Boolean(session)}
          onClick={() => enter("criar")}
          className="mt-6 h-12 w-full rounded-full bg-[#a8c7fa] text-lg font-medium text-[#062e6f] disabled:opacity-40"
        >
          Criar sala
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-white/40">
          <div className="h-px flex-1 bg-white/10" /> ou <div className="h-px flex-1 bg-white/10" />
        </div>

        <label className="block text-sm text-white/70" htmlFor="sumico-codigo">
          Código da sala
        </label>
        <div className="mt-2 flex gap-3">
          <input
            id="sumico-codigo"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
            placeholder="ABCD"
            autoCapitalize="characters"
            className="h-12 w-full min-w-0 rounded-2xl border border-white/15 bg-white/5 px-4 font-mono text-xl tracking-[0.4em] text-white uppercase outline-none focus:border-[#a8c7fa]"
          />
          <button
            type="button"
            disabled={busy || !name.trim() || code.length !== 4 || Boolean(session)}
            onClick={() => enter("entrar")}
            className="h-12 shrink-0 rounded-full border border-white/25 px-6 font-medium text-[#a8c7fa] disabled:opacity-40"
          >
            Entrar
          </button>
        </div>
        {session && !room && <p className="mt-6 text-sm text-white/60">A ligar à sala…</p>}
        {error && <p className="mt-6 rounded-2xl bg-[#ff5252]/15 p-3 text-sm text-[#ffb4ab]">{error}</p>}
      </Shell>
    );
  }

  const isHost = room.hostId === session.id;
  const onlinePlayers = room.players.filter((p) => p.online);

  if (room.phase === "sala") {
    return (
      <Shell onBack={exit}>
        <div className="text-sm text-white/60">Código da sala</div>
        <div className="mt-1 flex items-center gap-4">
          <div className="font-mono text-5xl font-semibold tracking-[0.25em] text-white">{room.code}</div>
          <button type="button" onClick={share} className="h-10 rounded-full border border-white/25 px-4 text-sm font-medium text-[#a8c7fa]">
            {copied ? "Copiado!" : "Partilhar"}
          </button>
        </div>

        <h2 className="mt-8 text-xl font-semibold text-white">Jogadores ({onlinePlayers.length}/{MP.maxPlayers})</h2>
        <ul className="mt-3 divide-y divide-white/10 rounded-2xl bg-white/5">
          {onlinePlayers.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#a8c7fa]/20 text-sm font-semibold text-[#a8c7fa]">
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="flex-1 truncate text-white">
                {p.name}
                {p.id === session.id && <span className="text-white/40"> (tu)</span>}
              </span>
              {p.isHost && <span className="text-xs text-white/50">👑 anfitrião</span>}
            </li>
          ))}
        </ul>

        {isHost ? (
          <>
            <h2 className="mt-8 text-xl font-semibold text-white">Regras</h2>
            <Option label="Duração">
              {DURATIONS.map((d) => (
                <Chip key={d} active={settings.duration === d} onClick={() => setSettings({ ...settings, duration: d })}>
                  {d / 60} min
                </Chip>
              ))}
            </Option>
            <Option label="Caçadores">
              {[1, 2, 3].map((n) => (
                <Chip key={n} active={settings.hunters === n} onClick={() => setSettings({ ...settings, hunters: n })}>
                  {n}
                </Chip>
              ))}
            </Option>
            <Option label="Radar a cada">
              {PING_OPTIONS.map((s) => (
                <Chip key={s} active={settings.pingEvery === s} onClick={() => setSettings({ ...settings, pingEvery: s })}>
                  {s}s
                </Chip>
              ))}
            </Option>
            <button
              type="button"
              disabled={busy || onlinePlayers.length < 2}
              onClick={start}
              className="mt-8 h-12 w-full rounded-full bg-[#a8c7fa] text-lg font-medium text-[#062e6f] disabled:opacity-40"
            >
              {onlinePlayers.length < 2 ? "À espera de mais jogadores…" : "Começar partida"}
            </button>
          </>
        ) : (
          <p className="mt-8 rounded-2xl bg-white/5 p-4 text-center text-sm text-white/70">À espera que o anfitrião comece a partida…</p>
        )}

        <div className="mt-8 space-y-2 text-sm leading-relaxed text-white/60">
          <p>🔴 Os <b className="text-white">caçadores</b> esperam {MP.headStart}s e depois vão à procura. Vêem os fugitivos de perto e a zona aproximada de cada um quando o radar dispara.</p>
          <p>🔵 Os <b className="text-white">fugitivos</b> vêem os companheiros, escondem-se nos arbustos e usam o disfarce para fugir ao radar.</p>
          <p>Para apanhar um fugitivo, basta encostares-te a ele. Os fugitivos ganham se pelo menos um sobreviver até ao fim.</p>
        </div>
        {error && <p className="mt-6 rounded-2xl bg-[#ff5252]/15 p-3 text-sm text-[#ffb4ab]">{error}</p>}
      </Shell>
    );
  }

  // jogo e fim
  const t = hud?.t ?? -1;
  const role = room.me.role;
  const aliveHiders = room.players.filter((p) => p.role === "fugitivo" && p.status === "vivo").length;
  const banner =
    room.phase !== "jogo"
      ? ""
      : t < 0
        ? "A partida vai começar…"
        : role === "espectador"
          ? "Entraste a meio: estás a ver. Jogas na próxima ronda."
          : room.me.status === "apanhado"
            ? "Foste apanhado! Agora estás a ver."
            : room.me.status === "sem-energia"
              ? "Ficaste sem energia. Agora estás a ver."
              : t < MP.headStart
                ? role === "cacador"
                  ? `Os fugitivos estão a esconder-se… sais em ${Math.ceil(MP.headStart - t)}s`
                  : `Esconde-te! Os caçadores saem em ${Math.ceil(MP.headStart - t)}s`
                : "";

  return (
    <div className="fixed inset-0 bg-[#0e0f13] text-white select-none touch-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" {...controls.canvasHandlers} />

      {room.phase === "jogo" && hud && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-4">
            <div className="rounded-2xl bg-black/55 px-4 py-2 backdrop-blur">
              <div className="text-xs text-white/60">{role === "cacador" ? "Caçador" : role === "fugitivo" ? "Fugitivo" : "A ver"}</div>
              <div className="font-mono text-2xl font-semibold tabular-nums">{fmt(room.settings.duration - Math.max(0, t))}</div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1 pt-1 text-center">
              {t >= MP.headStart && (
                <div className={`rounded-full px-3 py-1 text-xs font-medium ${hud.nextPing < 4 ? "animate-pulse bg-[#ff5252]" : "bg-black/55 text-white/80"}`}>
                  📡 Radar em {Math.ceil(hud.nextPing)}s
                </div>
              )}
              {banner && <div className="rounded-full bg-[#a8c7fa] px-3 py-1 text-xs font-semibold text-[#062e6f]">{banner}</div>}
              {hud.toast && <div className="rounded-full bg-[#ff5252]/90 px-3 py-1 text-xs font-semibold">{hud.toast}</div>}
              {role === "fugitivo" && room.me.status === "vivo" && hud.hidden && (
                <div className="rounded-full bg-[#2e7d32]/90 px-3 py-1 text-xs">Escondido no arbusto</div>
              )}
              {hud.disguise > 0 && <div className="rounded-full bg-[#7c4dff]/90 px-3 py-1 text-xs">Disfarce {hud.disguise.toFixed(1)}s</div>}
              {unstable && <div className="rounded-full bg-black/70 px-3 py-1 text-xs text-[#ffca28]">Ligação instável…</div>}
            </div>
            <div className="rounded-2xl bg-black/55 px-4 py-2 text-right backdrop-blur">
              <div className="text-xs text-white/60">Fugitivos</div>
              <div className="font-mono text-2xl font-semibold tabular-nums">{aliveHiders}</div>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 sm:p-4">
            {role === "fugitivo" && room.me.status === "vivo" ? (
              <>
                <div className="pointer-events-none w-40 rounded-2xl bg-black/55 px-4 py-2 backdrop-blur">
                  <div className="mb-1 flex justify-between text-xs text-white/60">
                    <span>Energia</span>
                    <span>🪙 {hud.coins}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/15">
                    <div className={`h-full rounded-full ${hud.energy < 30 ? "bg-[#ff5252]" : "bg-[#a8c7fa]"}`} style={{ width: `${hud.energy}%` }} />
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
              </>
            ) : (
              <button type="button" onClick={exit} className="rounded-full bg-black/55 px-4 py-2 text-sm text-white/80 backdrop-blur">
                Sair
              </button>
            )}
          </div>
        </>
      )}

      {room.phase === "fim" && (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-black/70 p-6 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-[#1e1f24] p-6">
            <div className="text-center">
              <div className="mb-2 text-5xl">{room.winner === "fugitivos" ? "🏃" : "🚨"}</div>
              <h2 className="text-2xl font-semibold">{room.winner === "fugitivos" ? "Os fugitivos ganharam!" : "Os caçadores ganharam!"}</h2>
            </div>
            <ul className="mt-5 space-y-2">
              {[...room.players]
                .filter((p) => p.role !== "espectador")
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-2">
                    <span className={`h-3 w-3 rounded-full ${p.role === "cacador" ? "bg-[#ff5252]" : "bg-[#a8c7fa]"}`} />
                    <span className="min-w-0 flex-1 truncate">
                      {p.name}
                      <span className="block text-xs text-white/50">
                        {p.role === "cacador"
                          ? `${p.catches} captura${p.catches === 1 ? "" : "s"}`
                          : p.status === "apanhado"
                            ? "apanhado"
                            : p.status === "sem-energia"
                              ? "sem energia"
                              : p.status === "desligado"
                                ? "desligou-se"
                                : "sobreviveu"}
                      </span>
                    </span>
                    <span className="font-mono font-semibold">{p.score}</span>
                  </li>
                ))}
            </ul>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={exit} className="h-12 flex-1 rounded-full border border-white/25 font-medium text-[#a8c7fa]">
                Sair
              </button>
              {isHost ? (
                <button
                  type="button"
                  disabled={busy || onlinePlayers.length < 2}
                  onClick={start}
                  className="h-12 flex-1 rounded-full bg-[#a8c7fa] font-medium text-[#062e6f] disabled:opacity-40"
                >
                  Nova ronda
                </button>
              ) : (
                <div className="flex h-12 flex-1 items-center justify-center text-center text-xs text-white/60">À espera do anfitrião…</div>
              )}
            </div>
            {error && <p className="mt-4 text-center text-sm text-[#ffb4ab]">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Shell({ children, onBack }: { children: React.ReactNode; onBack: () => void }) {
  return (
    <div className="min-h-full bg-[#121316] text-[#e3e3e3]">
      <div className="mx-auto max-w-xl px-5 py-6 sm:py-10">
        <button type="button" onClick={onBack} className="mb-6 text-sm text-[#a8c7fa]">
          ← Voltar
        </button>
        {children}
      </div>
    </div>
  );
}

function Option({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <div className="mb-2 text-sm text-white/60">{label}</div>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 flex-1 rounded-full border text-sm font-medium transition ${
        active ? "border-[#a8c7fa] bg-[#a8c7fa]/15 text-white" : "border-white/15 text-white/70"
      }`}
    >
      {children}
    </button>
  );
}
