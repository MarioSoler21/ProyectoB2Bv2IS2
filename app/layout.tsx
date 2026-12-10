import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Toaster } from "@/components/ui/sonner";
import { RegistrarServiceWorker } from "@/components/registrar-service-worker";
import { PRODUCTO } from "@/lib/branding";
import { COLOR_MARCA, URL_SITIO } from "@/lib/sitio";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPCION = `${PRODUCTO.nombre}: ${PRODUCTO.lema.toLowerCase()}. Catálogo, pedidos de clientes y vendedores, despacho e inventario en un solo lugar.`;
const TITULO_COMPARTIDO = `${PRODUCTO.nombre} · ${PRODUCTO.lema}`;

export const metadata: Metadata = {
  metadataBase: URL_SITIO,
  title: { default: PRODUCTO.nombre, template: `%s · ${PRODUCTO.nombre}` },
  description: DESCRIPCION,
  applicationName: PRODUCTO.nombre,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_HN",
    siteName: PRODUCTO.nombre,
    title: TITULO_COMPARTIDO,
    description: DESCRIPCION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO_COMPARTIDO,
    description: DESCRIPCION,
  },
  appleWebApp: { capable: true, title: PRODUCTO.nombre, statusBarStyle: "default" },
  other: { "learn-verification": "LEARN-CAP-8FCEDD08" },
};

export const viewport: Viewport = {
  themeColor: COLOR_MARCA,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
        {/* Métricas: visitas (Analytics) y Core Web Vitals reales (Speed Insights). */}
        <Analytics />
        <SpeedInsights />
        <Toaster />
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
