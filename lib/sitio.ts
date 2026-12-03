/**
 * URL pública del sitio. Se usa para canonical, Open Graph, robots.txt y
 * sitemap.xml. En otro dominio se cambia con NEXT_PUBLIC_SITE_URL.
 */
export const URL_SITIO = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://proyecto-b2-bv2-is-2.vercel.app",
);

/** Color de la marca (azul del isotipo), usado en el manifest y theme-color. */
export const COLOR_MARCA = "#001c6b";
