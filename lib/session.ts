import { cache } from "react";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSesionFake } from "@/lib/auth/fake-login";
import { getEstadoCuenta, type EstadoCuenta } from "@/lib/cuenta";
import { getTenant } from "@/lib/data/admin";

/**
 * Sesion real de la app: usuario autenticado con Supabase Auth (correo +
 * contraseña, ver app/login/) + su(s) fila(s) en public.usuarios + el
 * tenant activo. Un mismo auth.users puede tener una fila usuarios por
 * tenant (docs/arquitectura-multitenant.md §2) — cuando eso pasa, el usuario puede
 * cambiar de negocio activo (ver `negocios` + setActiveTenant) sin volver a
 * loguearse.
 *
 * Se resuelve con el cliente admin (service_role) porque las paginas de
 * app/(dashboard) todavia leen/escriben filtrando explicitamente por
 * tenant_id en vez de confiar en RLS (ver TODOs en lib/data/*.ts).
 */
export type Session = {
  id: string; // tenant_id activo — string para calzar con la firma de lib/data/*.ts
  slug: string;
  nombreEmpresa: string;
  usuarioId: number;
  usuarioNombre: string;
  rol: string;
  email: string;
  negocios: { tenantId: string; nombreEmpresa: string; rol: string }[];
  /** Mensualidad y carga inicial de la empresa activa. */
  cuenta: EstadoCuenta;
};

const ACTIVE_TENANT_COOKIE = "active_tenant_id";

type FilaMembresia = {
  id: number;
  nombre: string;
  rol: string;
  tenant_id: number;
  tenants: { id: number; slug: string; nombre_empresa: string } | null;
};

/**
 * Empieza a traer el estado de la cuenta y el branding de una empresa sin
 * esperarlos. Como las dos funciones usan `cache`, quien las pida después en
 * el mismo render recibe la misma consulta ya en vuelo. Si falla, el error
 * aparece en ese await (acá solo se evita el "unhandled rejection").
 */
export function precargarEmpresa(tenantId: string) {
  getEstadoCuenta(tenantId).catch(() => {});
  getTenant(tenantId).catch(() => {});
}

/** tenant_id que el servidor guardó en app_metadata del JWT (si lo hay). */
function tenantDelJwt(claims: { app_metadata?: Record<string, unknown> }): string | null {
  const valor = claims.app_metadata?.tenant_id;
  return valor == null ? null : String(valor);
}

export const getSession = cache(async (): Promise<Session | null> => {
  const sesionFake = await getSesionFake();
  if (sesionFake) return sesionFake;

  // getClaims verifica el JWT con las llaves públicas del proyecto (sin ir a
  // Supabase Auth); el proxy ya lo refrescó si había expirado.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const cookieStore = await cookies();
  const activeTenantId = cookieStore.get(ACTIVE_TENANT_COOKIE)?.value;

  // La empresa activa casi siempre es la de la cookie o la del JWT: sus datos
  // se piden en paralelo con las membresías en vez de esperar a resolverlas.
  const probable = activeTenantId ?? tenantDelJwt(claims);
  if (probable) precargarEmpresa(probable);

  // Usuario y empresa en una sola consulta (embed de PostgREST).
  const { data: filas, error: usuariosError } = await createAdminClient()
    .from("usuarios")
    .select("id, nombre, rol, tenant_id, tenants!inner(id, slug, nombre_empresa)")
    .eq("auth_user_id", claims.sub)
    .eq("activo", true)
    .eq("tenants.activo", true)
    .order("id");
  if (usuariosError) throw usuariosError;

  const membresias = ((filas ?? []) as unknown as FilaMembresia[])
    .filter((u) => u.tenants !== null)
    .map((u) => ({
      tenantId: String(u.tenants!.id),
      slug: u.tenants!.slug,
      nombreEmpresa: u.tenants!.nombre_empresa,
      usuarioId: u.id,
      usuarioNombre: u.nombre,
      rol: u.rol,
    }));
  if (membresias.length === 0) return null;

  const activa =
    membresias.find((m) => m.tenantId === activeTenantId) ?? membresias[0];

  return {
    cuenta: await getEstadoCuenta(activa.tenantId),
    id: activa.tenantId,
    slug: activa.slug,
    nombreEmpresa: activa.nombreEmpresa,
    usuarioId: activa.usuarioId,
    usuarioNombre: activa.usuarioNombre,
    rol: activa.rol,
    email: typeof claims.email === "string" ? claims.email : "",
    negocios: membresias.map((m) => ({
      tenantId: m.tenantId,
      nombreEmpresa: m.nombreEmpresa,
      rol: m.rol,
    })),
  };
});

/**
 * Fija el tenant activo (cookie server-only). Solo se puede llamar desde una
 * Server Action / Route Handler (no desde un Server Component). No hace
 * falta validar que el tenantId pertenezca al usuario acá: getSession()
 * ignora cualquier valor que no matchee una fila usuarios real del usuario
 * autenticado (fail-safe por diseño).
 */
export async function setActiveTenant(tenantId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_TENANT_COOKIE, tenantId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
}
