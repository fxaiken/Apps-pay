import { useEffect, useRef, useState } from "react";
import { distance, gpsPingTime, type GpsFix } from "@shared/protocol";
import { GameMap } from "./game-map";
import { alertUser, openLocationSettings, watchLocation, type LocationError } from "./location";
import { Hider, Hunter } from "./characters";
import { Choice, Confetti, fmt, meters } from "./logo";
import {
  applySoloDisguise,
  asGps,
  createSolo,
  DEFAULT_SOLO,
  SOLO,
  SOLO_OPTIONS,
  soloScore,
  soloStep,
  soloZoneRadius,
  type SoloSettings,
  type SoloState,
} from "./solo";

const BEST_KEY = "sumico-solo-recorde";
const SETTINGS_KEY = "sumico-solo-regras";

function loadSettings(): SoloSettings {
  try {
    return { ...DEFAULT_SOLO, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<SoloSettings>) };
  } catch {
    return DEFAULT_SOLO;
  }
}

/** Treino a solo contra drones virtuais, com o GPS real e sem internet. */
export function SoloGame({ onExit }: { onExit: () => void }) {
  const [settings, setSettings] = useState<SoloSettings>(loadSettings);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [gpsError, setGpsError] = useState<LocationError | null>(null);
  const [, setTick] = useState(0);
  const [toast, setToast] = useState<{ text: string; until: number } | null>(null);
  const [recenter, setRecenter] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY) ?? 0));

  const game = useRef<SoloState | null>(null);
  const fixRef = useRef<GpsFix | null>(null);
  const lastDanger = useRef(0);

  const show = (text: string) => setToast({ text, until: Date.now() + 4000 });

  const advance = () => {
    const s = game.current;
    if (!s) return;
    const events = soloStep(s, Date.now(), fixRef.current);
    for (const e of events) {
      if (e.type === "radar") {
        if (e.hidden) {
          show("🎭 O disfarce enganou o radar");
          alertUser("Radar", "O disfarce enganou o radar.");
        } else {
          show("📡 Radar! Os drones sabem por onde andas — muda de sítio");
          alertUser("📡 Radar!", "Os drones sabem por onde andas. Muda de sítio!");
        }
      } else if (e.type === "visto") {
        show("🚨 Um drone viu-te! Foge!");
        alertUser("🚨 Um drone viu-te!", "Foge! A bateria dele aguenta 15 segundos de perseguição.", [500, 100, 500, 100, 500]);
      } else if (e.type === "perigo" && Date.now() - lastDanger.current > 10_000) {
        lastDanger.current = Date.now();
        alertUser("⚠ Drone por perto", `Há um drone a ~${e.dist} m.`);
      } else if (e.type === "fora") {
        show("⭕ Saíste da zona: os drones vêem-te!");
        alertUser("⭕ Fora da zona", "Volta para dentro: assim os drones vêem-te sempre.");
      } else if (e.type === "apanhado" || e.type === "venceu") {
        const score = soloScore(s);
        if (score > Number(localStorage.getItem(BEST_KEY) ?? 0)) {
          localStorage.setItem(BEST_KEY, String(score));
          setBest(score);
        }
        alertUser(e.type === "venceu" ? "🏆 Escapaste!" : "🚨 Apanhado!", `${score} pontos.`, 800);
      }
    }
    setTick((n) => n + 1);
  };

  // GPS
  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    watchLocation(
      (f) => {
        fixRef.current = f;
        setFix(f);
        setGpsError(null);
        advance();
      },
      (e) => setGpsError(e),
    ).then((s) => {
      if (cancelled) s();
      else stop = s;
    });
    return () => {
      cancelled = true;
      stop?.();
    };
    // advance usa refs; o GPS só arranca uma vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // relógio do jogo
  useEffect(() => {
    const t = setInterval(advance, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    const f = fixRef.current;
    if (!f) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    game.current = createSolo(settings, { lat: f.lat, lng: f.lng });
    setTick((n) => n + 1);
  };

  const exit = () => {
    if (game.current?.status === "jogo" && !window.confirm("Desistir do treino?")) return;
    onExit();
  };

  const s = game.current;
  const gpsOk = fix && !gpsError;

  if (!s) {
    return (
      <div className="screen">
        <button type="button" className="link back" onClick={onExit}>
          ← Menu
        </button>
        <h1>Treino com drones</h1>
        <p className="muted">
          Sem internet e sem amigos: foges de drones caçadores virtuais pelas ruas, com o GPS verdadeiro. A zona fica centrada onde estás agora.
        </p>
        <div className={`gps ${gpsOk ? "ok" : "wait"}`}>
          {gpsError === "sem-permissao" ? (
            <button type="button" className="link" onClick={openLocationSettings}>
              ⚠ Sem permissão de localização — abrir definições
            </button>
          ) : gpsOk ? (
            `📍 GPS ok · ±${Math.round(fix.acc)} m`
          ) : (
            "📍 À procura de GPS… (vai para a rua ou para perto de uma janela)"
          )}
        </div>

        <Choice label="Velocidade dos drones" value={settings.speed} options={SOLO_OPTIONS.speed.map((o) => o.v)} format={(v) => SOLO_OPTIONS.speed.find((o) => o.v === v)?.label ?? `${v} m/s`} onChange={(speed) => setSettings({ ...settings, speed })} />
        <Choice label="Drones" value={settings.drones} options={SOLO_OPTIONS.drones} format={String} onChange={(drones) => setSettings({ ...settings, drones })} />
        <Choice label="Tamanho da zona (raio)" value={settings.radius} options={SOLO_OPTIONS.radius} format={meters} onChange={(radius) => setSettings({ ...settings, radius })} />
        <Choice label="Duração" value={settings.duration} options={SOLO_OPTIONS.duration} format={(m) => `${m} min`} onChange={(duration) => setSettings({ ...settings, duration })} />
        <Choice label="Radar a cada" value={settings.pingEvery} options={SOLO_OPTIONS.pingEvery} format={(m) => `${m} min`} onChange={(pingEvery) => setSettings({ ...settings, pingEvery })} />

        <button type="button" className="btn primary" disabled={!gpsOk} onClick={start}>
          {gpsOk ? "Começar treino" : "À espera do GPS…"}
        </button>
        {best > 0 && <p className="muted tiny center-text">Recorde: {best} pontos</p>}

        <div className="howto">
          <h2>Regras do treino</h2>
          <p>🏃 Tens {settings.hideTime} min para te afastares do centro antes de os drones levantarem voo.</p>
          <p>📡 A cada radar, os drones ficam a saber onde andas (±{SOLO.pingNoise} m) e vão lá ver. Muda de sítio!</p>
          <p>👀 Um drone vê-te a menos de {SOLO.vision} m e persegue-te, mas a bateria só aguenta {SOLO.chaseMs / 1000} s — depois tem de recarregar.</p>
          <p>🎭 O disfarce (um por treino) apaga-te do próximo radar e despista quem te persegue.</p>
          <p>⭕ A zona encolhe até metade. Fora dela, os drones vêem-te sempre.</p>
          <p>📳 Com o ecrã desligado, o telemóvel vibra e avisa-te por notificação.</p>
          <p className="muted tiny">Joga em sítios seguros e atenção ao trânsito: os drones voam por cima dos prédios, tu não.</p>
        </div>
      </div>
    );
  }

  const now = Date.now();
  const elapsed = (now - s.startAt) / 1000;
  const hiding = elapsed < s.settings.hideTime * 60;
  const zoneR = soloZoneRadius(s, elapsed);
  const nextPingIn = gpsPingTime(s.ping + 1, asGps(s.settings)) - elapsed;
  const nearest = fix ? Math.min(...s.drones.map((d) => distance(d, fix))) : Infinity;
  const toastText = toast && toast.until > now ? toast.text : "";
  // durante a espera, os drones estão todos na base (o centro): mostra-se um só marcador
  const waiting = s.drones.every((d) => d.mode === "espera");
  const base = {
    id: "base",
    name: "Base",
    role: "cacador" as const,
    lat: s.center.lat,
    lng: s.center.lng,
    kind: "radar" as const,
    uncertainty: 0,
    at: now,
    label: `Base dos drones (${s.drones.length})`,
  };
  const seen = waiting ? [base] : s.drones.map((d) => {
    const live = now - d.seen.at < 3000;
    return {
      id: String(d.id),
      name: `Drone ${d.id}`,
      role: "cacador" as const,
      lat: live ? d.lat : d.seen.lat,
      lng: live ? d.lng : d.seen.lng,
      kind: live ? ("vivo" as const) : ("radar" as const),
      uncertainty: live ? 0 : 20,
      at: d.seen.at,
      label: live
        ? `Drone ${d.id}${d.mode === "persegue" ? " · a perseguir!" : d.mode === "recarrega" ? " · a recarregar" : ""}`
        : `Drone ${d.id} · visto ${fmt((now - d.seen.at) / 1000)} atrás`,
    };
  });

  return (
    <div className="game">
      <GameMap center={s.center} zoneRadius={zoneR} me={fix} myRole="fugitivo" seen={seen} recenter={recenter} />
      <div className="hud-top">
        <div className="card">
          <div className="tiny muted">🔵 Treino</div>
          <div className="big">{fmt(s.settings.duration * 60 - elapsed)}</div>
        </div>
        <div className="mid">
          {s.status === "jogo" && !hiding && <div className={`chip ${nextPingIn < 15 ? "hot" : ""}`}>📡 Radar em {fmt(nextPingIn)}</div>}
          {s.status === "jogo" && hiding && (
            <div className="chip light">Afasta-te do centro! Os drones levantam voo em {fmt(s.settings.hideTime * 60 - elapsed)}</div>
          )}
          {toastText && <div className="chip hot">{toastText}</div>}
          {s.status === "jogo" && !hiding && nearest < SOLO.danger && <div className="chip hot pulse">⚠ Drone a ~{Math.round(nearest)} m!</div>}
          {s.outside && s.status === "jogo" && <div className="chip warn">Fora da zona — volta para dentro!</div>}
          {gpsError && <div className="chip warn">GPS indisponível</div>}
        </div>
        <div className="card right">
          <div className="tiny muted">Pontos</div>
          <div className="big">{soloScore(s)}</div>
        </div>
      </div>

      <button type="button" className="fab recenter" onClick={() => setRecenter((n) => n + 1)} aria-label="Centrar em mim">
        ◎
      </button>
      <button type="button" className="fab exit" onClick={exit} aria-label="Sair">
        ✕
      </button>

      {s.status === "jogo" && (
        <div className="hud-bottom">
          <button
            type="button"
            className="btn purple"
            disabled={!s.disguiseLeft}
            onClick={() => {
              if (applySoloDisguise(s)) {
                show("🎭 Disfarce activo: o próximo radar não te vê");
                setTick((n) => n + 1);
              }
            }}
          >
            🎭 {s.disguiseLeft ? "Usar disfarce" : s.disguisePing > s.ping ? "Disfarce activo" : "Disfarce usado"}
          </button>
        </div>
      )}

      {s.status !== "jogo" && (
        <div className="overlay">
          {s.status === "venceu" && <Confetti />}
          <div className={`sheet ${s.status === "venceu" ? "win" : ""}`}>
            {s.status === "venceu" ? <Hider className="char" size={110} /> : <Hunter className="char" size={110} />}
            <h2>{s.status === "venceu" ? "Escapaste aos drones!" : "Um drone apanhou-te!"}</h2>
            <p className="muted">Aguentaste {fmt((s.endedAt - s.startAt) / 1000)}.</p>
            <div className="stats">
              <div>
                <span className="muted tiny">Pontos</span>
                <b>{soloScore(s)}</b>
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
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  game.current = null;
                  setTick((n) => n + 1);
                }}
              >
                Outra vez
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
