import { useCallback, useEffect, useRef, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import {
  DEFAULT_GPS_SETTINGS,
  GPS,
  GPS_OPTIONS,
  gpsPingTime,
  gpsZoneRadius,
  type GpsFix,
  type GpsSettings,
  type GpsSyncResponse,
} from "@shared/protocol";
import { api, ApiError, defaultServer, getServer, savedName, savedSession, saveName, saveSession, setServer, type Session } from "./api";
import { cleanCode, CODE_LENGTH } from "./net";
import { CityGame } from "./city-game";
import { Diagnostic } from "./diagnostic";
import { WebInstallHint } from "./web-install";
import { GameMap } from "./game-map";
import { alertUser, openLocationSettings, vibrate, watchLocation, type LocationError } from "./location";
import { Avatar, Hider, Hunter, RadarSweep } from "./characters";
import { Choice, Confetti, fmt, Logo, meters } from "./logo";
import { SoloGame } from "./solo-game";

/** Modo online: partidas com amigos na rua, por código de sala, através do servidor. */
export function OnlineGame({ onExit, onDiagnose, initialCode = "" }: { onExit: () => void; onDiagnose: () => void; initialCode?: string }) {
  const [session, setSession] = useState<Session | null>(savedSession);
  const [room, setRoom] = useState<GpsSyncResponse | null>(null);
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [gpsError, setGpsError] = useState<LocationError | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(initialCode);
  const [settings, setSettings] = useState<GpsSettings>(DEFAULT_GPS_SETTINGS);
  const [clock, setClock] = useState(() => Date.now());
  const [toast, setToast] = useState<{ text: string; until: number } | null>(null);
  const [recenter, setRecenter] = useState(0);
  const [offline, setOffline] = useState(false);
  const [editServer, setEditServer] = useState(false);
  const [serverInput, setServerInput] = useState(getServer);
  const [reveal, setReveal] = useState<"cacador" | "fugitivo" | null>(null);

  const fixRef = useRef<GpsFix | null>(null);
  const gpsErrorRef = useRef<LocationError | null>(null);
  const roomRef = useRef<GpsSyncResponse | null>(null);
  const offsetRef = useRef(0);
  const lastSync = useRef(0);
  const inFlight = useRef(false);
  const failures = useRef(0);
  const lastPing = useRef(0);
  const lastDanger = useRef(0);
  const lastPhase = useRef<string>("");

  const show = (text: string, ms = 4000) => setToast({ text, until: Date.now() + ms });

  const reset = useCallback((message = "") => {
    saveSession(null);
    setSession(null);
    setRoom(null);
    roomRef.current = null;
    lastPing.current = 0;
    lastPhase.current = "";
    if (message) setError(message);
  }, []);

  // ----------------------------------------------------------- sincronização
  const doSync = useCallback(async () => {
    if (!session || inFlight.current) return;
    inFlight.current = true;
    lastSync.current = Date.now();
    const f = fixRef.current;
    const t0 = Date.now();
    try {
      // O GPS só avisa quando nos mexemos: parado num esconderijo, a última posição continua
      // válida enquanto o GPS estiver a funcionar. Envia-se com a hora actual.
      const res = await api<GpsSyncResponse>({
        action: "sync",
        ...session,
        fix: f && !gpsErrorRef.current ? { ...f, at: Date.now() } : undefined,
      });
      const t1 = Date.now();
      const off = res.now - (t0 + t1) / 2;
      offsetRef.current = roomRef.current ? offsetRef.current * 0.7 + off * 0.3 : off;

      // eventos: radar, perigo, fim
      if (res.phase === "jogo" && res.ping > lastPing.current && lastPing.current > 0) {
        if (res.me.role === "fugitivo" && res.me.status === "vivo") {
          const text = res.me.disguisedPing === res.ping ? "🎭 O disfarce escondeu-te deste radar" : "📡 Radar! Os caçadores viram a tua zona";
          show(text);
          alertUser("Radar", text, [200, 100, 200]);
        } else if (res.me.role === "cacador") {
          show("📡 Radar! Vê no mapa onde andam os fugitivos");
          alertUser("Radar", "Vê no mapa onde andam os fugitivos", [200, 100, 200]);
        } else vibrate([200, 100, 200]);
      }
      if (res.phase === "jogo") lastPing.current = res.ping || 0.5;
      if (res.danger !== null && Date.now() - lastDanger.current > 10_000) {
        lastDanger.current = Date.now();
        alertUser("⚠ Caçador por perto!", `Está a cerca de ${res.danger} m de ti.`, [400, 150, 400, 150, 400]);
      }
      if (lastPhase.current === "jogo" && res.phase === "fim") alertUser("Fim da partida", "Abre o Sumiço para ver o resultado.", 800);
      if (lastPhase.current !== "jogo" && res.phase === "jogo") {
        if (res.me.role === "cacador" || res.me.role === "fugitivo") {
          setReveal(res.me.role);
          setTimeout(() => setReveal(null), 6000);
        }
        alertUser("A partida começou!", res.me.role === "cacador" ? "Espera o fim do tempo para esconder e vai à caça." : "Esconde-te depressa!", 300);
        lastPing.current = res.ping || 0.5;
      }
      lastPhase.current = res.phase;

      roomRef.current = res;
      setRoom(res);
      failures.current = 0;
      setOffline(false);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 404)) reset(err.message);
      // um pedido perdido não é uma sala em baixo: só avisa à segunda falha seguida
      else if (++failures.current >= 2) setOffline(true);
    } finally {
      inFlight.current = false;
    }
  }, [session, reset]);

  useEffect(() => {
    if (!session) return;
    doSync();
    const t = setInterval(() => {
      const every = roomRef.current?.phase === "jogo" ? GPS.syncMs : 3000;
      if (Date.now() - lastSync.current >= every) doSync();
    }, 500);
    return () => clearInterval(t);
  }, [session, doSync]);

  // GPS enquanto estiver numa sala
  useEffect(() => {
    if (!session) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    watchLocation(
      (f) => {
        fixRef.current = f;
        setFix(f);
        setGpsError(null);
        gpsErrorRef.current = null;
        // em segundo plano os temporizadores abrandam: aproveitar cada posição para sincronizar
        if (Date.now() - lastSync.current >= GPS.syncMs) doSync();
      },
      (e) => {
        gpsErrorRef.current = e;
        setGpsError(e);
      },
    ).then((s) => {
      if (cancelled) s();
      else stop = s;
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [session, doSync]);

  // relógio para as contagens
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // botão "voltar" do Android: durante uma sala, minimiza em vez de fechar
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = CapApp.addListener("backButton", () => {
      if (roomRef.current) CapApp.minimizeApp();
      else CapApp.exitApp();
    });
    return () => {
      h.then((x) => x.remove());
    };
  }, []);

  // ----------------------------------------------------------- acções
  const run = async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const enter = (action: "criar" | "entrar") =>
    run(async () => {
      saveName(name.trim());
      const s =
        action === "criar"
          ? await api<Session>({ action, name })
          : await api<Session>({ action, name, code });
      saveSession(s);
      setSession(s);
    });

  const start = () =>
    run(async () => {
      if (!session) return;
      const f = fixRef.current;
      if (!f) throw new Error("Ainda sem GPS. Espera uns segundos ao ar livre.");
      await api({ action: "iniciar", ...session, settings, center: { lat: f.lat, lng: f.lng } });
      await doSync();
    });

  const leave = () => {
    if (!session) return;
    if (session.host && (roomRef.current?.players.length ?? 0) > 1) {
      if (!window.confirm("Criaste esta sala: o teu telemóvel é o árbitro. Se saíres, a sala fecha para todos. Sair?")) return;
    } else if (roomRef.current?.phase === "jogo" && !window.confirm("Sair da partida a meio?")) return;
    api({ action: "sair", ...session }).catch(() => {});
    reset();
  };

  const catchOne = (target: string, who: string) =>
    run(async () => {
      if (!session) return;
      await api({ action: "apanhar", ...session, target });
      vibrate(600);
      show(`🚨 Apanhaste ${who}!`);
      await doSync();
    });

  const imCaught = () => {
    if (!session || !window.confirm("Confirmas que foste apanhado?")) return;
    run(async () => {
      await api({ action: "fui-apanhado", ...session });
      await doSync();
    });
  };

  const disguise = () => {
    if (!session || !window.confirm("Usar o disfarce? O próximo radar não te mostra. Só tens um por partida.")) return;
    run(async () => {
      await api({ action: "disfarce", ...session });
      show("🎭 Disfarce activo: o próximo radar não te apanha");
      await doSync();
    });
  };

  const share = async () => {
    if (!session) return;
    const text = `Joga Sumiço comigo! Código da sala: ${session.code}\nCom a app instalada, abre: sumico://sala/${session.code}`;
    try {
      await Share.share({ title: "Sumiço", text, dialogTitle: "Convidar amigos" });
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        show("Convite copiado");
      } catch {
        // partilha cancelada
      }
    }
  };

  // ----------------------------------------------------------- vistas
  const gpsBadge = (
    <div className={`gps ${fix && !gpsError ? "ok" : "wait"}`}>
      {gpsError === "sem-permissao" ? (
        <button type="button" className="link" onClick={openLocationSettings}>
          ⚠ Sem permissão de localização — abrir definições
        </button>
      ) : fix && !gpsError ? (
        `📍 GPS ok · ±${Math.round(fix.acc)} m`
      ) : (
        "📍 À procura de GPS…"
      )}
    </div>
  );

  if (!session) {
    return (
      <div className="screen">
        <button type="button" className="link back" onClick={onExit}>
          ← Menu
        </button>
        <div className="hero">
          <Logo />
          <h1>Sumiço</h1>
          <p className="muted">Esconde-esconde a sério, na rua, com GPS.</p>
        </div>

        <label className="label" htmlFor="nome">
          O teu nome
        </label>
        <input id="nome" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Ex.: Rita" />

        <button type="button" className="btn primary" disabled={busy || !name.trim()} onClick={() => enter("criar")}>
          Criar sala
        </button>

        <div className="divider">
          <span>ou entra numa sala</span>
        </div>
        <div className="row">
          <input
            className="input code"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
            placeholder="CÓDIGO"
            autoCapitalize="characters"
            aria-label="Código da sala"
          />
          <button type="button" className="btn outline" disabled={busy || !name.trim() || code.length !== CODE_LENGTH} onClick={() => enter("entrar")}>
            Entrar
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        <button type="button" className="link diag-link" onClick={onDiagnose}>
          📶 Testar ligação
        </button>

        <div className="howto">
          <h2>Como se joga</h2>
          <p>🔴 <b>Caçadores</b> esperam uns minutos de olhos fechados e depois vão à procura.</p>
          <p>📡 De tempos a tempos, o <b>radar</b> mostra aos caçadores a zona aproximada de cada fugitivo — e aos fugitivos onde estão os caçadores.</p>
          <p>⭕ A <b>zona</b> encolhe. Quem sair dela aparece ao vivo no mapa dos caçadores.</p>
          <p>🙌 Para apanhar, o caçador tem de chegar a poucos metros e carregar em <b>Apanhar</b>.</p>
          <p>🎭 Cada fugitivo tem um <b>disfarce</b> que o esconde de um radar.</p>
        </div>

        <div className="server">
          {editServer ? (
            <div className="row">
              <input
                className="input small"
                value={serverInput}
                onChange={(e) => setServerInput(e.target.value)}
                placeholder="https://o-teu-site.vercel.app"
                aria-label="Endereço do servidor"
                inputMode="url"
              />
              <button
                type="button"
                className="btn outline small"
                onClick={() => {
                  setServer(serverInput);
                  setServerInput(getServer());
                  setEditServer(false);
                }}
              >
                Guardar
              </button>
            </div>
          ) : (
            <button type="button" className="link" onClick={() => setEditServer(true)}>
              {getServer() ? `Servidor próprio: ${getServer()}` : "Ligação directa entre telemóveis (sem servidor)"} ✎
            </button>
          )}
          {editServer && (
            <p className="muted tiny">
              Opcional. Deixa vazio para jogar sem servidor: o telemóvel de quem cria a sala faz de árbitro.
              {defaultServer && " (Vazio = servidor por omissão desta versão.)"}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="screen center">
        <Logo />
        <p className="muted">{offline ? "Sem resposta da sala (o telemóvel de quem a criou tem de ter a app aberta e internet). A tentar outra vez…" : "A ligar à sala…"}</p>
        <button type="button" className="btn outline" onClick={() => reset()}>
          Cancelar
        </button>
      </div>
    );
  }

  const isHost = room.hostId === session.id;
  const online = room.players.filter((p) => p.online);

  if (room.phase === "sala") {
    return (
      <div className="screen">
        <button type="button" className="link back" onClick={leave}>
          ← Sair da sala
        </button>
        <div className="muted">Código da sala</div>
        <div className="row code-row">
          <div className="room-code">{session.code}</div>
          <button type="button" className="btn outline small" onClick={share}>
            Convidar
          </button>
        </div>
        {gpsBadge}

        <h2>
          Jogadores ({online.length}/{GPS.maxPlayers})
        </h2>
        <ul className="players">
          {online.map((p) => (
            <li key={p.id}>
              <Avatar name={p.name} />
              <span className="grow">
                {p.name}
                {p.id === session.id && <span className="muted"> (tu)</span>}
              </span>
              {p.isHost && <span className="muted tiny">👑 anfitrião</span>}
            </li>
          ))}
        </ul>

        {isHost ? (
          <>
            <h2>Regras</h2>
            <p className="muted tiny">A zona fica centrada onde estás quando carregares em Começar.</p>
            <Choice label="Tamanho da zona (raio)" value={settings.radius} options={GPS_OPTIONS.radius} format={meters} onChange={(radius) => setSettings({ ...settings, radius })} />
            <Choice label="Duração" value={settings.duration} options={GPS_OPTIONS.duration} format={(m) => `${m} min`} onChange={(duration) => setSettings({ ...settings, duration })} />
            <Choice label="Tempo para se esconderem" value={settings.hideTime} options={GPS_OPTIONS.hideTime} format={(m) => `${m} min`} onChange={(hideTime) => setSettings({ ...settings, hideTime })} />
            <Choice label="Radar a cada" value={settings.pingEvery} options={GPS_OPTIONS.pingEvery} format={(m) => `${m} min`} onChange={(pingEvery) => setSettings({ ...settings, pingEvery })} />
            <Choice label="Caçadores" value={settings.hunters} options={[1, 2, 3]} format={String} onChange={(hunters) => setSettings({ ...settings, hunters })} />
            <button type="button" className="btn primary" disabled={busy || online.length < 2 || !fix} onClick={start}>
              {online.length < 2 ? "À espera de mais jogadores…" : !fix ? "À espera do GPS…" : "Começar partida"}
            </button>
          </>
        ) : (
          <p className="note">À espera que o anfitrião comece a partida…</p>
        )}
        {error && <p className="error">{error}</p>}
        <p className="muted tiny">
          Durante a partida o Sumiço partilha a tua localização com o servidor da sala, mesmo com o ecrã desligado (verás uma notificação). Ao saíres da sala, pára.
        </p>
      </div>
    );
  }

  // ----------------------------------------------------------- partida / fim
  const serverNow = clock + offsetRef.current;
  const elapsed = (serverNow - room.startAt) / 1000;
  const s = room.settings;
  const role = room.me.role;
  const alive = room.me.status === "vivo";
  const hiding = elapsed < s.hideTime * 60;
  const nextPingIn = gpsPingTime(room.ping + 1, s) - elapsed;
  const zoneR = gpsZoneRadius(elapsed, s);
  const hidersLeft = room.players.filter((p) => p.role === "fugitivo" && p.status !== "apanhado").length;
  const toastText = toast && toast.until > clock ? toast.text : "";

  let banner = "";
  if (room.phase === "jogo") {
    if (elapsed < 0) banner = "A partida vai começar…";
    else if (role === "espectador") banner = "Entraste a meio: estás a ver. Jogas na próxima ronda.";
    else if (!alive && room.me.status === "apanhado") banner = "Foste apanhado! Agora vês todos no mapa.";
    else if (hiding)
      banner =
        role === "cacador"
          ? `Fecha os olhos e conta! Podes ir em ${fmt(s.hideTime * 60 - elapsed)}`
          : `Esconde-te! Os caçadores saem em ${fmt(s.hideTime * 60 - elapsed)}`;
  }

  return (
    <div className="game">
      <GameMap center={room.center} zoneRadius={zoneR} me={fix} myRole={role} seen={room.seen} recenter={recenter} />

      <div className="hud-top">
        <div className="card">
          <div className="tiny muted">{role === "cacador" ? "🔴 Caçador" : role === "fugitivo" ? "🔵 Fugitivo" : "👀 A ver"}</div>
          <div className="big">{fmt(s.duration * 60 - Math.max(0, elapsed))}</div>
        </div>
        <div className="mid">
          {room.phase === "jogo" && !hiding && elapsed >= 0 && (
            <div className={`chip ${nextPingIn < 15 ? "hot" : ""}`}>📡 Radar em {fmt(nextPingIn)}</div>
          )}
          {banner && <div className="chip light">{banner}</div>}
          {toastText && <div className="chip hot">{toastText}</div>}
          {room.danger !== null && role === "fugitivo" && alive && <div className="chip hot pulse">⚠ Caçador a ~{room.danger} m!</div>}
          {offline && <div className="chip warn">Sem ligação à sala — a tentar…</div>}
          {gpsError && <div className="chip warn">GPS indisponível</div>}
        </div>
        <div className="card right">
          <div className="tiny muted">Fugitivos</div>
          <div className="big">{hidersLeft}</div>
        </div>
      </div>

      <button type="button" className="fab recenter" onClick={() => setRecenter((n) => n + 1)} aria-label="Centrar em mim">
        ◎
      </button>
      <button type="button" className="fab exit" onClick={leave} aria-label="Sair">
        ✕
      </button>

      {room.phase === "jogo" && (
        <div className="hud-bottom">
          {role === "cacador" && alive && !hiding && (
            <>
              {room.catchable.length === 0 ? (
                <div className="hint">Aproxima-te de um fugitivo (a menos de ~{GPS.catchBase} m) para o poderes apanhar.</div>
              ) : (
                room.catchable.map((c) => (
                  <button key={c.id} type="button" className="btn danger" disabled={busy} onClick={() => catchOne(c.id, c.name)}>
                    🙌 Apanhar {c.name} ({c.dist} m)
                  </button>
                ))
              )}
            </>
          )}
          {role === "fugitivo" && alive && (
            <div className="row">
              <button type="button" className="btn purple" disabled={busy || !room.me.disguiseLeft} onClick={disguise}>
                🎭 {room.me.disguiseLeft ? "Disfarce" : room.me.disguisedPing > room.ping ? "Disfarce activo" : "Disfarce usado"}
              </button>
              <button type="button" className="btn outline" disabled={busy} onClick={imCaught}>
                Fui apanhado
              </button>
            </div>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      )}

      {reveal && room.phase === "jogo" && (
        <button type="button" className={`reveal ${reveal}`} onClick={() => setReveal(null)}>
          <span className="kicker">A partida começou · tu és</span>
          {reveal === "cacador" ? <Hunter className="char" size={170} /> : <Hider className="char" size={170} />}
          <span className="role">{reveal === "cacador" ? "CAÇADOR" : "FUGITIVO"}</span>
          <p>
            {reveal === "cacador"
              ? `Fecha os olhos e conta: sais daqui a ${s.hideTime} min. Depois usa o radar e apanha-os!`
              : `Tens ${s.hideTime} min para te esconderes antes de os caçadores saírem. Corre!`}
          </p>
          <span className="tap">Toca para continuar</span>
        </button>
      )}

      {room.phase === "fim" && (
        <div className="overlay">
          {((room.winner === "fugitivos" && role === "fugitivo") || (room.winner !== "fugitivos" && role === "cacador")) && <Confetti />}
          <div className={`sheet ${(room.winner === "fugitivos") === (role === "fugitivo") ? "win" : ""}`}>
            {room.winner === "fugitivos" ? <Hider className="char" size={110} /> : <Hunter className="char" size={110} />}
            <h2>{room.winner === "fugitivos" ? "Os fugitivos ganharam!" : "Os caçadores ganharam!"}</h2>
            <ul className="players">
              {[...room.players]
                .filter((p) => p.role !== "espectador")
                .sort((a, b) => b.score - a.score)
                .map((p) => (
                  <li key={p.id}>
                    <span className={`dot ${p.role}`} />
                    <span className="grow">
                      {p.name}
                      <span className="block muted tiny">
                        {p.role === "cacador"
                          ? `${p.catches} captura${p.catches === 1 ? "" : "s"}`
                          : p.status === "apanhado"
                            ? "apanhado"
                            : "sobreviveu"}
                      </span>
                    </span>
                    <b>{p.score}</b>
                  </li>
                ))}
            </ul>
            <div className="row">
              <button type="button" className="btn outline" onClick={leave}>
                Sair
              </button>
              {isHost && (
                <button type="button" className="btn primary" disabled={busy || online.length < 2 || !fix} onClick={start}>
                  Nova ronda
                </button>
              )}
            </div>
            {!isHost && <p className="muted tiny center-text">À espera de que o anfitrião comece outra ronda…</p>}
            {error && <p className="error">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

type Mode = "menu" | "online" | "solo" | "cidade" | "diagnostico";

/** sumico://sala/ABC123 (convite) ou sumico://diagnostico */
function parseLink(url: string): { mode: Mode; code?: string } | null {
  const m = /^sumico:\/\/([^/?#]+)(?:\/([^/?#]+))?/i.exec(url);
  if (!m) return null;
  if (m[1].toLowerCase() === "diagnostico") return { mode: "diagnostico" };
  if (m[1].toLowerCase() === "sala" && m[2]) return { mode: "online", code: cleanCode(m[2]) };
  return null;
}

export function App() {
  const [mode, setMode] = useState<Mode>(() => (savedSession() ? "online" : "menu"));
  const [invite, setInvite] = useState("");
  const toMenu = () => setMode("menu");

  // só nas compilações de teste (simulador de iPhone no GitHub): abre o diagnóstico sozinho
  useEffect(() => {
    if (import.meta.env.VITE_AUTODIAG !== "1") return;
    const t = setTimeout(() => setMode("diagnostico"), 6000);
    return () => clearTimeout(t);
  }, []);

  // links: convites e diagnóstico (abrem a app no sítio certo)
  useEffect(() => {
    const go = (url: string | undefined) => {
      const l = url ? parseLink(url) : null;
      if (!l) return;
      if (l.mode === "online" && savedSession()) return; // já está numa sala
      setInvite(l.code ?? "");
      setMode(l.mode);
    };
    CapApp.getLaunchUrl()
      .then((r) => go(r?.url))
      .catch(() => {});
    const h = CapApp.addListener("appUrlOpen", (e) => go(e.url));
    return () => {
      h.then((x) => x.remove()).catch(() => {});
    };
  }, []);

  if (mode === "diagnostico") return <Diagnostic onExit={toMenu} />;
  if (mode === "online") return <OnlineGame key={invite} initialCode={invite} onExit={toMenu} onDiagnose={() => setMode("diagnostico")} />;
  if (mode === "solo") return <SoloGame onExit={toMenu} />;
  if (mode === "cidade") return <CityGame onExit={toMenu} />;
  return (
    <div className="screen">
      <div className="hero-stage">
        <RadarSweep size={220} />
        <Hider className="char left" size={96} />
        <Logo className="logo" size={92} />
        <Hunter className="char right" size={104} />
      </div>
      <h1 className="title">Sumiço</h1>
      <p className="tagline">Esconde-esconde a sério, na rua, com GPS.</p>
      <WebInstallHint />
      <div className="modes">
        <button type="button" className="mode featured" onClick={() => setMode("online")}>
          <span className="icon">👥</span>
          <span>
            <b>Jogar com amigos</b>
            <span className="muted tiny">Cria uma sala, partilha o código e joguem na rua: fugitivos contra caçadores. Sem contas nem servidores.</span>
            <span className="tag">Online · GPS</span>
          </span>
        </button>
        <button type="button" className="mode solo" onClick={() => setMode("solo")}>
          <span className="icon">🛸</span>
          <span>
            <b>Treino com drones</b>
            <span className="muted tiny">Sozinho na rua, foge de drones caçadores virtuais à tua volta.</span>
            <span className="tag off">Offline · GPS</span>
          </span>
        </button>
        <button type="button" className="mode city" onClick={() => setMode("cidade")}>
          <span className="icon">🏙️</span>
          <span>
            <b>Jogo rápido na cidade</b>
            <span className="muted tiny">Foge dos caçadores numa cidade desenhada no ecrã. Joga em qualquer sítio.</span>
            <span className="tag off">Offline · sem GPS</span>
          </span>
        </button>
      </div>
    </div>
  );
}
