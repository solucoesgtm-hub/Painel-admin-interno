import type { NextConfig } from "next";

// A política de conteúdo (CSP) das telas é montada a cada acesso, com nonce, em src/proxy.ts.
// As rotas de API só devolvem JSON: nada pode rodar nelas.
const cspApi = "default-src 'none'; frame-ancestors 'none'";

const cabecalhos = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      { source: "/:path*", headers: cabecalhos },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: cspApi }] },
    ];
  },
};

export default nextConfig;
