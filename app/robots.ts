import type { MetadataRoute } from "next";

import { URL_SITIO } from "@/lib/sitio";

/** Solo se indexan las páginas públicas; el panel y los links de cliente no. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/registro"],
      disallow: [
        "/api/",
        "/home",
        "/dashboard",
        "/admin",
        "/despacho",
        "/descargas",
        "/facturas",
        "/mis-clientes",
        "/operador",
        "/pedido",
        "/pedidos/",
        "/suscripcion",
        "/bienvenida",
      ],
    },
    sitemap: new URL("/sitemap.xml", URL_SITIO).toString(),
    host: URL_SITIO.origin,
  };
}
