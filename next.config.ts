import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
