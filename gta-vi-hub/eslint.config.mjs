import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "data/**", "hosted/dist/**"]),
  // As imagens são carregamentos do servidor com permissões; next/image não as pode otimizar.
  { rules: { "@next/next/no-img-element": "off" } },
]);
