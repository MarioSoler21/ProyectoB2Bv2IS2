"use client";

import { useCallback } from "react";

import { useLocalStorage } from "@/hooks/use-local-storage";
import type { BorradorPedido } from "@/lib/portal/borrador";
import type { FechaISO, PedidoNuevo } from "@/lib/portal/types";

/**
 * Borrador del pedido de un día, autoguardado en el navegador: recargar o
 * cambiar de día no pierde lo que el cliente iba armando.
 */

const prefijoBorrador = (token: string) => `portal:${token}:borrador:`;

/**
 * @param inicial Con qué arranca el borrador si no hay nada guardado.
 *   Debe ser estable entre renders (useMemo en quien llama).
 */
export function useBorrador(token: string, fecha: FechaISO, inicial: BorradorPedido) {
  const [guardado, guardar] = useLocalStorage<BorradorPedido>(
    `${prefijoBorrador(token)}${fecha}`,
  );

  const actualizar = useCallback(
    (cambio: (borrador: BorradorPedido) => BorradorPedido) =>
      guardar((actual) => cambio(actual ?? inicial)),
    [guardar, inicial],
  );

  const descartar = useCallback(() => guardar(null), [guardar]);

  return { borrador: guardado ?? inicial, actualizar, descartar };
}

/** Borra los borradores de días que ya pasaron, para no acumular basura. */
export function limpiarBorradoresVencidos(token: string, hoy: FechaISO): void {
  const prefijo = prefijoBorrador(token);
  const vencidas = Object.keys(localStorage).filter(
    (clave) => clave.startsWith(prefijo) && clave.slice(prefijo.length) < hoy,
  );
  vencidas.forEach((clave) => localStorage.removeItem(clave));
}

/**
 * Antes había un carrito aparte (varios días juntos). Lo que haya quedado ahí
 * pasa al borrador de su día, si ese día no tiene uno, y el carrito se borra.
 */
export function migrarCarritoAntiguo(token: string): void {
  const claveCarrito = `portal:${token}:carrito`;
  const crudo = localStorage.getItem(claveCarrito);
  if (crudo === null) return;
  try {
    const pedidos = JSON.parse(crudo) as PedidoNuevo[];
    for (const p of Array.isArray(pedidos) ? pedidos : []) {
      const clave = `${prefijoBorrador(token)}${p.fechaEntrega}`;
      if (localStorage.getItem(clave) !== null || !Array.isArray(p.lineas)) continue;
      const borrador: BorradorPedido = {
        lineas: p.lineas,
        notas: p.notas ?? "",
        origen: "carrito",
        avisoCerrado: true,
      };
      localStorage.setItem(clave, JSON.stringify(borrador));
    }
  } catch {
    // Carrito ilegible: se descarta.
  }
  localStorage.removeItem(claveCarrito);
}
