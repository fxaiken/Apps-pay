import { Capacitor, registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { GpsFix } from "@shared/protocol";

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

export type LocationError = "sem-permissao" | "indisponivel";

/**
 * Segue a localização. Na app (Android/iOS) continua a funcionar com o ecrã desligado,
 * com uma notificação fixa enquanto estás numa sala. No browser usa a API normal.
 * Devolve a função para parar.
 */
export async function watchLocation(onFix: (f: GpsFix) => void, onError: (e: LocationError) => void): Promise<() => void> {
  if (Capacitor.isNativePlatform()) {
    if (Capacitor.getPlatform() === "android") {
      // Android 13+: sem esta permissão a notificação (e o GPS em segundo plano) não arranca
      try {
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== "granted") await LocalNotifications.requestPermissions();
      } catch {
        // versões antigas do Android não precisam
      }
    }
    const id = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: "Sumiço em jogo",
        backgroundMessage: "A partilhar a tua localização com a sala. Sai da sala para parar.",
        requestPermissions: true,
        stale: false,
        distanceFilter: 2,
      },
      (location, error) => {
        if (error) {
          onError(error.code === "NOT_AUTHORIZED" ? "sem-permissao" : "indisponivel");
          return;
        }
        if (location)
          onFix({ lat: location.latitude, lng: location.longitude, acc: location.accuracy, at: location.time ?? Date.now() });
      },
    );
    return () => {
      BackgroundGeolocation.removeWatcher({ id }).catch(() => {});
    };
  }

  if (!("geolocation" in navigator)) {
    onError("indisponivel");
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    (p) => onFix({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, at: p.timestamp }),
    (e) => onError(e.code === e.PERMISSION_DENIED ? "sem-permissao" : "indisponivel"),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}

export function openLocationSettings() {
  if (Capacitor.isNativePlatform()) BackgroundGeolocation.openSettings().catch(() => {});
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // sem vibração
  }
}

let notifId = 1;

/**
 * Alerta: vibra sempre; se a app estiver em segundo plano (ecrã desligado ou noutra app),
 * mostra também uma notificação do sistema. Funciona sem internet.
 */
export function alertUser(title: string, body: string, pattern: number | number[] = [300, 120, 300]) {
  vibrate(pattern);
  if (!Capacitor.isNativePlatform() || document.visibilityState === "visible") return;
  LocalNotifications.schedule({
    notifications: [{ id: notifId++, title, body, smallIcon: "ic_stat_sumico", iconColor: "#7C4DFF" }],
  }).catch(() => {});
}
