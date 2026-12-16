/**
 * Qué puede hacer cada rol. Es la única fuente de verdad: la usan el menú,
 * las páginas (lib/auth/acceso.ts) y las server actions. Ocultar un botón no
 * protege nada; lo que protege es que la página y la acción lo verifiquen.
 *
 * No importa nada del servidor: el menú (componente cliente) también lo usa.
 */

export const ROLES = [
  "admin",
  "vendedor",
  "despacho",
  "operador_bodega",
  "cliente_portal",
] as const;

export type Rol = (typeof ROLES)[number];

const PERMISOS = {
  /** Armar pedidos desde "Mis clientes". */
  tomar_pedidos: ["admin", "vendedor"],
  /** Ver la cartera completa (sin esto, solo los clientes asignados a uno). */
  ver_todos_los_clientes: ["admin"],
  /** Tablero de despacho: avanzar estados, editar y anular pedidos. */
  despachar: ["admin", "despacho"],
  /** Reportes descargables (PDF/CSV de pedidos). */
  descargar_reportes: ["admin", "despacho"],
  /** Por producto: qué clientes lo ven y a qué precio (el vendedor, solo su cartera). */
  precios_por_cliente: ["admin", "vendedor"],
  /** Cuentas por cobrar: saldos y abonos (el vendedor, solo su cartera). */
  cuentas_por_cobrar: ["admin", "vendedor"],
  /** Métricas del negocio. */
  ver_dashboard: ["admin"],
  /** Usuarios, clientes, catálogo, stock, zonas y configuración. */
  administrar: ["admin"],
} as const satisfies Record<string, readonly Rol[]>;

export type Permiso = keyof typeof PERMISOS;

export function puede(rol: string, permiso: Permiso): boolean {
  return (PERMISOS[permiso] as readonly string[]).includes(rol);
}

/** Secciones del panel y el permiso que pide cada una (menú y accesos de /home). */
export const SECCIONES = [
  { href: "/mis-clientes", permiso: "tomar_pedidos" },
  { href: "/productos", permiso: "precios_por_cliente" },
  { href: "/despacho", permiso: "despachar" },
  { href: "/cuentas", permiso: "cuentas_por_cobrar" },
  { href: "/admin", permiso: "administrar" },
  { href: "/dashboard", permiso: "ver_dashboard" },
  { href: "/descargas", permiso: "descargar_reportes" },
] as const satisfies readonly { href: string; permiso: Permiso }[];

export type HrefSeccion = (typeof SECCIONES)[number]["href"];

export function seccionesPermitidas(rol: string): HrefSeccion[] {
  return SECCIONES.filter((s) => puede(rol, s.permiso)).map((s) => s.href);
}

/**
 * Dónde aterriza cada rol al entrar: siempre /home, que muestra los accesos
 * de su rol. (El parámetro queda por si algún rol necesita otro inicio.)
 */
export function inicioDeRol(_rol: string): string {
  return "/home";
}
