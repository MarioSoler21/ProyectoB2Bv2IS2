/**
 * Planes de la mensualidad de Pedidly. Precio en USD por mes.
 *
 * Los límites se muestran pero todavía no se aplican en la app (ver
 * contexto/pendientes.md). No importa nada del servidor: lo usan la página de
 * suscripción (cliente) y las acciones.
 */
export const PLANES = [
  {
    id: "basico",
    nombre: "Básico",
    precio: 60,
    resumen: "Para empezar a recibir pedidos por el portal.",
    incluye: ["Hasta 3 usuarios", "Portal de pedidos para tus clientes", "Tablero de despacho"],
  },
  {
    id: "profesional",
    nombre: "Profesional",
    precio: 120,
    resumen: "Para equipos con vendedores en ruta.",
    incluye: [
      "Hasta 10 usuarios",
      "Cartera por vendedor",
      "Inventario y dashboard del negocio",
    ],
  },
  {
    id: "empresa",
    nombre: "Empresa",
    precio: 200,
    resumen: "Para distribuidoras grandes.",
    incluye: ["Usuarios ilimitados", "Todo lo del Profesional", "Soporte prioritario"],
  },
] as const;

export type PlanId = (typeof PLANES)[number]["id"];

export const PLAN_INICIAL: PlanId = "basico";

export function getPlan(id: string) {
  return PLANES.find((p) => p.id === id) ?? null;
}
