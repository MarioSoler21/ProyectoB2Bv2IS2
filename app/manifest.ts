import type { MetadataRoute } from "next";

import { PRODUCTO } from "@/lib/branding";
import { COLOR_MARCA } from "@/lib/sitio";

/** Manifest de la PWA: Next lo sirve en /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${PRODUCTO.nombre} · ${PRODUCTO.lema}`,
    short_name: PRODUCTO.nombre,
    description: `${PRODUCTO.nombre}: ${PRODUCTO.lema.toLowerCase()}`,
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: COLOR_MARCA,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
