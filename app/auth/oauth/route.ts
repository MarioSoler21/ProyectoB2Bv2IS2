import { log } from "@/lib/observabilidad/log";
import { NextResponse, type NextRequest } from "next/server";

import { cerrarSesionFake } from "@/lib/auth/fake-login";
import { PROVEEDORES_OAUTH, esProveedorOAuth, proveedoresActivos } from "@/lib/auth/oauth";
import { createClient } from "@/lib/supabase/server";

/**
 * Arranca el login con Google o Microsoft: pide a Supabase la URL del
 * proveedor (guarda el verificador PKCE en una cookie) y redirige ahí.
 * Es un GET con enlace normal para no chocar con `form-action 'self'` de la CSP.
 */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const proveedor = searchParams.get("proveedor");
  if (!esProveedorOAuth(proveedor) || !(await proveedoresActivos()).includes(proveedor)) {
    return NextResponse.redirect(new URL("/login?error=proveedor", origin));
  }

  await cerrarSesionFake();
  const config = PROVEEDORES_OAUTH[proveedor];
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: config.supabase,
    options: {
      redirectTo: `${origin}/auth/callback`,
      scopes: config.scopes,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url) {
    log.error("auth.oauth_inicio", { proveedor, error });
    return NextResponse.redirect(new URL("/login?error=oauth", origin));
  }
  return NextResponse.redirect(data.url);
}
