/**
 * Entrar con Google o Microsoft (Supabase Auth, OAuth con PKCE).
 *
 * Flujo: /auth/oauth?proveedor=google → Supabase → Google → /auth/callback,
 * que canjea el código por la sesión. Si el correo ya tenía cuenta en Pedidly
 * (verificado por el proveedor), Supabase la vincula sola y la persona entra a
 * su empresa. Si es alguien nuevo, va a /registro a crear su empresa.
 *
 * Cada proveedor se activa en Supabase (Authentication → Providers) con su
 * Client ID y secret; acá solo se lista cuáles mostrar
 * (NEXT_PUBLIC_OAUTH_PROVEEDORES, por defecto los dos).
 */

export const PROVEEDORES_OAUTH = {
  google: { nombre: "Google", supabase: "google", scopes: undefined },
  // Microsoft en Supabase se llama "azure". El scope email hace falta para
  // recibir el correo de cuentas personales y de trabajo.
  microsoft: { nombre: "Microsoft", supabase: "azure", scopes: "email openid profile" },
} as const;

export type ProveedorOAuth = keyof typeof PROVEEDORES_OAUTH;

/**
 * Cookie de corta vida que marca "esto es conectar una cuenta desde Mi
 * cuenta", para que /auth/callback vuelva a /cuenta en vez de al panel.
 */
export const COOKIE_VINCULO = "vinculo_oauth";

/** Nombre del proveedor tal como lo guarda Supabase ("azure" es Microsoft). */
export function nombreDeProveedorSupabase(proveedor: string): string | null {
  const encontrado = Object.values(PROVEEDORES_OAUTH).find((p) => p.supabase === proveedor);
  return encontrado?.nombre ?? null;
}

export function esProveedorOAuth(valor: string | null): valor is ProveedorOAuth {
  return valor !== null && Object.hasOwn(PROVEEDORES_OAUTH, valor);
}

/** Proveedores pedidos por configuración (NEXT_PUBLIC_OAUTH_PROVEEDORES). */
function proveedoresConfigurados(): ProveedorOAuth[] {
  const lista = process.env.NEXT_PUBLIC_OAUTH_PROVEEDORES ?? "google,microsoft";
  return lista
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(esProveedorOAuth);
}

/**
 * Proveedores a mostrar en el login y el registro: los configurados que
 * además están activados en Supabase. Si un proveedor no está activado,
 * Supabase respondería un JSON de error en vez de la pantalla de Google o
 * Microsoft, así que su botón no se muestra. Se consulta /auth/v1/settings
 * (público) con caché de un minuto.
 */
export async function proveedoresActivos(): Promise<ProveedorOAuth[]> {
  const configurados = proveedoresConfigurados();
  if (configurados.length === 0) return [];
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" },
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const { external } = (await res.json()) as { external?: Record<string, boolean> };
    return configurados.filter((p) => external?.[PROVEEDORES_OAUTH[p].supabase] === true);
  } catch {
    return [];
  }
}
