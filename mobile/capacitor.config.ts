import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.sumico.gps",
  appName: "Sumiço",
  webDir: "dist",
  server: {
    androidScheme: "https",
    // permite testar contra um servidor http na rede local (ex.: http://192.168.1.20:3000)
    cleartext: true,
  },
  android: {
    // sem isto as actualizações de GPS param ao fim de ~5 min em segundo plano
    useLegacyBridge: true,
    allowMixedContent: true,
  },
  plugins: {
    // pedidos HTTP nativos: não são cortados em segundo plano e não precisam de CORS
    CapacitorHttp: { enabled: true },
  },
};

export default config;
