import type { NextConfig } from "next";

const security = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // As encomendas e a base de dados local nunca entram no pacote de produção.
  outputFileTracingExcludes: { "/**": ["./data/**/*"] },
  poweredByHeader: false,
  serverExternalPackages: ["@libsql/client", "libsql"],
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2_678_400,
    localPatterns: [{ pathname: "/media/**", search: "" }, { pathname: "/products/**", search: "" }, { pathname: "/brand/**", search: "" }, { pathname: "/loja/**", search: "" }],
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/s/files/1/0855/0429/5156/**" }],
  },
  experimental: { serverActions: { bodySizeLimit: "13mb" } },
  async headers() {
    return [{ source: "/:path*", headers: security }];
  },
  async redirects() {
    return [
      { source: "/loja", destination: "/", permanent: false },
      { source: "/bag", destination: "/checkout", permanent: false },
    ];
  },
};

export default nextConfig;
