import type { MetadataRoute } from "next";

import { URL_SITIO } from "@/lib/sitio";

/** Páginas públicas del sitio; lo privado redirige a /login y no se lista. */
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (ruta: string) => new URL(ruta, URL_SITIO).toString();
  return [
    { url: url("/"), changeFrequency: "monthly", priority: 1 },
    { url: url("/login"), changeFrequency: "yearly", priority: 0.6 },
    { url: url("/registro"), changeFrequency: "yearly", priority: 0.8 },
  ];
}
