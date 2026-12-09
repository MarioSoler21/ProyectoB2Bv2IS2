import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// El navegador habla directo con Supabase (Auth y datos), así que se permite
// ese origen en connect-src. Los logos de cada empresa pueden venir de otro
// dominio https, por eso img-src acepta https:.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : "";
const supabaseWs = supabase.replace(/^https:/, "wss:");

// Sin nonces: next-themes y Next usan scripts inline, de ahí 'unsafe-inline'.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${supabaseWs}`.trim(),
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  // Probar en dev desde 127.0.0.1 (sin las cookies de sesión de localhost).
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // El service worker siempre se pide de nuevo para tomar la versión nueva.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
  experimental: {
    // El uploader de logo acepta hasta 2 MB y el catálogo que lee la IA hasta
    // 10 MB (PDF, Word, Excel); el límite por defecto de body para Server
    // Actions es 1 MB. Dejamos margen para el overhead de multipart/form-data.
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
