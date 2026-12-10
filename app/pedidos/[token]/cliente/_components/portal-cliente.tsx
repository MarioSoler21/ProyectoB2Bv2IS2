"use client";

import { useEffect, useMemo, useState } from "react";

import { ConTecnologiaPedidly } from "@/components/logo-pedidly";
import { useHidratado } from "@/hooks/use-local-storage";
import type { PortalData } from "@/lib/data/portal";
import { borradorInicial, fijarCantidad, quitarLinea, totalEstimado } from "@/lib/portal/borrador";
import type { FechaISO, LineaPedido } from "@/lib/portal/types";

import { limpiarBorradoresVencidos, migrarCarritoAntiguo, useBorrador } from "../_hooks/use-borrador";
import { ArmadoPedido } from "./armado-pedido";
import { Carrito } from "./carrito";
import { EncabezadoPortal } from "./encabezado-portal";
import { EsqueletoArmado } from "./esqueleto-armado";
import { PedidosDelDia } from "./pedidos-del-dia";
import { SelectorDia } from "./selector-dia";

type Props = PortalData & {
  token: string;
  /** Variables CSS de la marca del tenant. */
  estiloMarca: React.CSSProperties;
};

/**
 * Pantalla del portal de cliente: se elige el día, se suman productos del
 * catálogo y el carrito (arriba o la barra de abajo) muestra el pedido en una
 * tabla para editarlo y enviarlo. Cada día guarda su borrador en el navegador.
 */
export function PortalCliente({
  token,
  estiloMarca,
  cliente,
  productos,
  dias,
  pedidos,
  sugerencias,
}: Props) {
  const hoy = dias[0].fecha;
  const hidratado = useHidratado();

  // Por defecto "Mañana": es para cuando se pide la gran mayoría de las veces.
  const [fecha, setFecha] = useState<FechaISO>(dias[1]?.fecha ?? hoy);
  const [armandoOtroPara, setArmandoOtroPara] = useState<FechaISO | null>(null);
  const [carritoAbierto, setCarritoAbierto] = useState(false);

  useEffect(() => {
    migrarCarritoAntiguo(token);
    limpiarBorradoresVencidos(token, hoy);
  }, [token, hoy]);

  const productosPorId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);
  const fechasConPedido = useMemo(() => new Set(pedidos.map((p) => p.fechaEntrega)), [pedidos]);

  const sugerencia = sugerencias[fecha];
  const inicial = useMemo(() => borradorInicial(sugerencia ?? []), [sugerencia]);
  const { borrador, actualizar, descartar } = useBorrador(token, fecha, inicial);
  const { lineas, notas } = borrador;
  const total = totalEstimado(lineas, productosPorId);

  const pedidosDelDia = pedidos.filter((p) => p.fechaEntrega === fecha);
  const mostrarEnviados = pedidosDelDia.length > 0 && armandoOtroPara !== fecha;
  const dia = dias.find((d) => d.fecha === fecha);

  const cambiarLineas = (cambio: (actuales: LineaPedido[]) => LineaPedido[]) =>
    actualizar((b) => ({ ...b, lineas: cambio(b.lineas) }));

  function seleccionarDia(nueva: FechaISO) {
    setFecha(nueva);
    setArmandoOtroPara(null);
  }

  function alEnviar() {
    descartar();
    setArmandoOtroPara(null);
    setCarritoAbierto(false);
  }

  return (
    <div style={estiloMarca} className="min-h-screen bg-background">
      <EncabezadoPortal
        cliente={cliente}
        productosEnPedido={hidratado && !mostrarEnviados ? lineas.length : 0}
        onAbrirCarrito={() => setCarritoAbierto(true)}
      />

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-5 pb-16">
        {cliente.branding.mensajePortal && (
          <p className="text-sm text-muted-foreground">{cliente.branding.mensajePortal}</p>
        )}

        <SelectorDia
          dias={dias}
          seleccionado={fecha}
          conPedido={fechasConPedido}
          onSeleccionar={seleccionarDia}
        />

        {mostrarEnviados ? (
          <PedidosDelDia pedidos={pedidosDelDia} onHacerOtro={() => setArmandoOtroPara(fecha)} />
        ) : hidratado ? (
          <ArmadoPedido
            productos={productos}
            lineas={lineas}
            total={total}
            mostrarAviso={borrador.origen === "sugerencia" && !borrador.avisoCerrado}
            onCerrarAviso={() => actualizar((b) => ({ ...b, avisoCerrado: true }))}
            onCambiarLineas={cambiarLineas}
            onVerPedido={() => setCarritoAbierto(true)}
          />
        ) : (
          <EsqueletoArmado />
        )}
      </main>

      <footer className="flex justify-center pb-8">
        <ConTecnologiaPedidly />
      </footer>

      <Carrito
        token={token}
        abierto={carritoAbierto}
        onAbiertoChange={setCarritoAbierto}
        fecha={fecha}
        entrega={dia ? `${dia.etiqueta} ${dia.fechaCorta}` : fecha}
        lineas={hidratado ? lineas : []}
        notas={notas}
        productosPorId={productosPorId}
        yaEnviado={mostrarEnviados}
        onCambiarCantidad={(id, cantidad) => cambiarLineas((ls) => fijarCantidad(ls, id, cantidad))}
        onQuitar={(id) => cambiarLineas((ls) => quitarLinea(ls, id))}
        onNotas={(texto) => actualizar((b) => ({ ...b, notas: texto }))}
        onHacerOtro={() => {
          setArmandoOtroPara(fecha);
          setCarritoAbierto(false);
        }}
        onEnviado={alEnviar}
        style={estiloMarca}
      />
    </div>
  );
}
