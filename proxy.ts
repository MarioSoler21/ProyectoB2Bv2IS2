import { NextResponse, type NextRequest } from "next/server";
import { traeCookieDeSesion, updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  // Quien ya entró y escribe el dominio va directo a su panel, sin pasar por
  // la portada ni por /login. /home valida la sesión de verdad: si la cookie
  // ya no sirve, manda al login.
  if (request.nextUrl.pathname === "/" && traeCookieDeSesion(request)) {
    return NextResponse.redirect(new URL("/home", request.url));
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Fuera del proxy: archivos estáticos, imágenes, PWA, SEO y el health check.
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|verificacion\\.txt|api/health|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
