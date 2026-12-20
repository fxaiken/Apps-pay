import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { GpsFix, LatLng, Role, SeenPlayer } from "@shared/protocol";

const HUNTER = "#ff5252";
const HIDER = "#a8c7fa";

interface Props {
  center: LatLng | null;
  zoneRadius: number | null;
  me: GpsFix | null;
  myRole: Role;
  seen: (SeenPlayer & { label?: string })[];
  /** Muda quando o utilizador pede para recentrar. */
  recenter: number;
}

const ago = (at: number) => {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  return s < 60 ? `há ${s} s` : `há ${Math.floor(s / 60)} min`;
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function GameMap({ center, zoneRadius, me, myRole, seen, recenter }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<L.LayerGroup | null>(null);
  const zone = useRef<L.Circle | null>(null);
  const meLayer = useRef<{ dot: L.CircleMarker; acc: L.Circle } | null>(null);
  const following = useRef(true);
  const fitted = useRef(false);
  const [noTiles, setNoTiles] = useState(false);

  // criar o mapa uma vez
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView(
      center ? [center.lat, center.lng] : [38.7223, -9.1393],
      16,
    );
    // grelha por baixo do mapa: sem internet continua a dar noção de distância
    const Grid = L.GridLayer.extend({
      createTile() {
        const c = document.createElement("canvas");
        c.width = c.height = 256;
        const g = c.getContext("2d");
        if (g) {
          g.strokeStyle = "rgba(255,255,255,0.07)";
          g.lineWidth = 1;
          for (let i = 0; i <= 256; i += 64) {
            g.beginPath();
            g.moveTo(i, 0);
            g.lineTo(i, 256);
            g.moveTo(0, i);
            g.lineTo(256, i);
            g.stroke();
          }
        }
        return c;
      },
    }) as new (o: L.GridLayerOptions) => L.GridLayer;
    const grid = new Grid({ zIndex: 0, maxZoom: 20 });
    grid.addTo(m);
    // Mapas sem chave: OpenStreetMap; se falhar, Esri. Escurecidos por CSS (classe "tiles-dark").
    const providers = [
      {
        url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        opts: { maxNativeZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
      },
      {
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        opts: { maxNativeZoom: 19, attribution: "Mapa &copy; Esri, OpenStreetMap" },
      },
    ];
    let current = 0;
    let errors = 0;
    let loaded = 0;
    const useProvider = (i: number): L.TileLayer => {
      const p = providers[i];
      const layer = L.tileLayer(p.url, { ...p.opts, maxZoom: 20, className: "tiles-dark", crossOrigin: false })
        .on("tileerror", () => {
          errors++;
          // nenhum mosaico deste fornecedor carregou: passa ao seguinte
          if (loaded === 0 && errors >= 4 && current < providers.length - 1) {
            m.removeLayer(layer);
            current++;
            errors = 0;
            useProvider(current);
          } else if (errors >= 4 && loaded === 0) setNoTiles(true);
        })
        .on("tileload", () => {
          loaded++;
          errors = 0;
          setNoTiles(false);
        })
        .addTo(m);
      return layer;
    };
    useProvider(0);
    L.control.scale({ metric: true, imperial: false, position: "bottomleft" }).addTo(m);
    m.on("dragstart", () => (following.current = false));
    layers.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // zona
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!center || !zoneRadius) {
      zone.current?.remove();
      zone.current = null;
      return;
    }
    if (!zone.current) {
      zone.current = L.circle([center.lat, center.lng], {
        radius: zoneRadius,
        color: "#ffffff",
        weight: 2,
        opacity: 0.8,
        fillColor: "#a8c7fa",
        fillOpacity: 0.04,
        interactive: false,
      }).addTo(m);
    } else {
      zone.current.setLatLng([center.lat, center.lng]);
      zone.current.setRadius(zoneRadius);
    }
    if (!fitted.current) {
      fitted.current = true;
      m.fitBounds(zone.current.getBounds(), { padding: [24, 24] });
      following.current = false;
    }
  }, [center, zoneRadius]);

  // eu
  useEffect(() => {
    const m = map.current;
    if (!m || !me) return;
    const color = myRole === "cacador" ? HUNTER : HIDER;
    if (!meLayer.current) {
      meLayer.current = {
        acc: L.circle([me.lat, me.lng], { radius: me.acc, color, weight: 1, opacity: 0.4, fillOpacity: 0.08, interactive: false }).addTo(m),
        dot: L.circleMarker([me.lat, me.lng], { radius: 9, color: "#fff", weight: 3, fillColor: color, fillOpacity: 1 }).addTo(m),
      };
    } else {
      meLayer.current.acc.setLatLng([me.lat, me.lng]).setRadius(me.acc).setStyle({ color });
      meLayer.current.dot.setLatLng([me.lat, me.lng]).setStyle({ fillColor: color });
    }
    if (following.current) m.panTo([me.lat, me.lng], { animate: true });
  }, [me, myRole]);

  // recentrar a pedido
  useEffect(() => {
    if (!recenter || !map.current || !me) return;
    following.current = true;
    map.current.setView([me.lat, me.lng], Math.max(map.current.getZoom(), 17));
    // só quando o botão é carregado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenter]);

  // outros jogadores
  useEffect(() => {
    const g = layers.current;
    if (!g) return;
    g.clearLayers();
    for (const p of seen) {
      const color = p.role === "cacador" ? HUNTER : HIDER;
      const radar = p.kind === "radar";
      if (radar || p.uncertainty > 15) {
        L.circle([p.lat, p.lng], {
          radius: p.uncertainty,
          color,
          weight: 2,
          dashArray: radar ? "6 6" : undefined,
          opacity: 0.9,
          fillOpacity: radar ? 0.12 : 0.06,
          interactive: false,
        }).addTo(g);
      }
      const label = escapeHtml(p.label ?? `${p.name}${radar ? ` · radar ${ago(p.at)}` : p.outside ? " · fora da zona!" : ""}`);
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div class="pin ${radar ? "pin-radar" : ""}" style="--c:${color}"><span></span><b>${label}</b></div>`,
          iconSize: [0, 0],
        }),
        interactive: false,
      }).addTo(g);
    }
  }, [seen]);

  return (
    <>
      <div ref={el} className="map" />
      {noTiles && <div className="map-offline">Sem internet: mapa das ruas indisponível. A grelha, a escala e as posições continuam certas.</div>}
    </>
  );
}
