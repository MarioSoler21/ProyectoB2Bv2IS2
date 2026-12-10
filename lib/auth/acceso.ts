import "server-only";

import { redirect } from "next/navigation";

import { inicioDeRol, puede, type Permiso } from "@/lib/auth/permisos";
import { getSession, type Session } from "@/lib/session";

/**
 * Guardas de acceso del servidor. Cada página y cada server action las llama
 * por su cuenta: el layout no alcanza, porque una navegación puede renderizar
 * la página sin volver a pasar por él.
 *
 * Además del rol, revisan la cuenta de la empresa: sin la mensualidad al día
 * nadie usa el panel (va a /suscripcion), y el admin de una empresa nueva pasa
 * primero por la carga inicial de datos (/bienvenida).
 */

/** Donde se importa el catálogo con IA. */
export const RUTA_IMPORTAR = "/admin/importar";

/**
 * Adónde mandar a alguien que acaba de entrar: a pagar, a la carga inicial, a
 * importar el catálogo (admin de una empresa sin productos) o a su sección
 * principal. Lo de importar solo se aplica al entrar: no bloquea el resto del
 * panel, por si prefiere cargar productos a mano.
 */
export function destinoDeSesion(sesion: Session): string {
  if (sesion.cuenta.suscripcion !== "activa") return "/suscripcion";
  const esAdmin = puede(sesion.rol, "administrar");
  if (!sesion.cuenta.onboardingCompleto && esAdmin) return "/bienvenida";
  if (!sesion.cuenta.tieneCatalogo && esAdmin) return RUTA_IMPORTAR;
  return inicioDeRol(sesion.rol);
}

/** Para páginas del panel: sesión con la cuenta al día y la carga inicial hecha. */
export async function exigirSesion(): Promise<Session> {
  const sesion = await getSession();
  if (!sesion) redirect("/login");
  const destino = destinoDeSesion(sesion);
  if (destino === "/suscripcion" || destino === "/bienvenida") redirect(destino);
  return sesion;
}

/** Para páginas: sin sesión va al login; sin permiso, al inicio. */
export async function exigirPermiso(permiso: Permiso): Promise<Session> {
  const sesion = await exigirSesion();
  if (!puede(sesion.rol, permiso)) redirect("/home");
  return sesion;
}

/** Error con un mensaje apto para mostrarle al usuario tal cual. */
export class SinPermiso extends Error {}

/**
 * Para server actions: lanza SinPermiso en vez de redirigir. No exige la carga
 * inicial (la bienvenida usa estas mismas acciones), pero sí la mensualidad.
 */
export async function sesionConPermiso(permiso: Permiso): Promise<Session> {
  const sesion = await getSession();
  if (!sesion) throw new SinPermiso("Tu sesión expiró. Vuelve a iniciar sesión.");
  if (sesion.cuenta.suscripcion !== "activa") {
    throw new SinPermiso("La mensualidad de tu empresa no está al día.");
  }
  if (!puede(sesion.rol, permiso)) {
    throw new SinPermiso("Tu rol no tiene permiso para hacer esto.");
  }
  return sesion;
}
