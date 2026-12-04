"use client";

import { useState } from "react";

import { SelectorCantidad } from "@/components/pedido/selector-cantidad";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FORMA_POR_DEFECTO,
  formaPedidoSchema,
  pistaForma,
  PLANTILLAS_FORMA,
  plantillaDe,
  type FormaPedido,
  type TipoForma,
} from "@/lib/pedido/forma-pedido";

const SIN_FORMA = "__sin_forma__";

type Props = {
  /** Forma guardada; null = sin forma propia. */
  defaultValue: FormaPedido | null;
  /** Qué significa "sin forma propia" acá: en la categoría es la de siempre; en el producto, la de su categoría. */
  sinFormaLabel: string;
  sinFormaDescripcion: string;
  /** Unidad que se muestra en la vista previa ("m", "libra"…). */
  unidad?: string;
  errors?: Record<string, string[]>;
};

/**
 * "Forma de pedir" en los formularios de admin: se elige una plantilla, se
 * ajustan paso / mínimo / decimales y se ve en vivo cómo lo pedirá el
 * cliente. Viaja al servidor como JSON en un campo oculto (forma_pedido),
 * que el servidor vuelve a validar.
 */
export function FormaPedidoField({
  defaultValue,
  sinFormaLabel,
  sinFormaDescripcion,
  unidad = "",
  errors,
}: Props) {
  const [tipo, setTipo] = useState<TipoForma | typeof SIN_FORMA>(defaultValue?.tipo ?? SIN_FORMA);
  // Texto tal cual se escribe, para no pelear con "0." mientras se tipea.
  const [valores, setValores] = useState(() => aTexto(defaultValue ?? FORMA_POR_DEFECTO));

  const forma: FormaPedido | null =
    tipo === SIN_FORMA
      ? null
      : {
          tipo,
          paso: Number(valores.paso),
          minimo: Number(valores.minimo),
          decimales: Number(valores.decimales),
        };
  const validacion = forma ? formaPedidoSchema.safeParse(forma) : null;
  const problema = validacion && !validacion.success ? validacion.error.issues[0] : undefined;
  const errorServidor = errors?.forma_pedido?.[0];
  const plantilla = tipo === SIN_FORMA ? null : plantillaDe(tipo);

  function elegir(nuevo: string) {
    if (nuevo === SIN_FORMA) {
      setTipo(SIN_FORMA);
      return;
    }
    const elegida = plantillaDe(nuevo as TipoForma);
    setTipo(elegida.tipo);
    setValores(aTexto(elegida.valores));
  }

  return (
    <fieldset className="space-y-3 rounded-xl border p-3">
      <legend className="px-1 text-sm font-medium">Forma de pedir</legend>
      <input type="hidden" name="forma_pedido" value={forma ? JSON.stringify(forma) : ""} />

      <Select value={tipo} onValueChange={elegir}>
        <SelectTrigger className="w-full" aria-label="Forma de pedir">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SIN_FORMA}>{sinFormaLabel}</SelectItem>
          {PLANTILLAS_FORMA.map((p) => (
            <SelectItem key={p.tipo} value={p.tipo}>
              {p.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        {plantilla ? `${plantilla.descripcion} Ej.: ${plantilla.ejemplo}.` : sinFormaDescripcion}
      </p>

      {forma && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <NumeroField
              id="forma_paso"
              label={tipo === "multiplo" ? "Tamaño del paquete" : "Cada + / − suma"}
              value={valores.paso}
              invalido={problema?.path[0] === "paso"}
              onChange={(paso) => setValores((v) => ({ ...v, paso }))}
            />
            <NumeroField
              id="forma_minimo"
              label="Mínimo"
              value={valores.minimo}
              invalido={problema?.path[0] === "minimo"}
              onChange={(minimo) => setValores((v) => ({ ...v, minimo }))}
            />
            <div className="space-y-1">
              <Label htmlFor="forma_decimales" className="text-xs">
                Decimales
              </Label>
              <Select
                value={valores.decimales}
                onValueChange={(decimales) => setValores((v) => ({ ...v, decimales }))}
              >
                <SelectTrigger id="forma_decimales" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Ninguno</SelectItem>
                  <SelectItem value="1">1 (2.5)</SelectItem>
                  <SelectItem value="2">2 (2.25)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {problema ? (
            <p className="text-xs text-destructive">{problema.message}</p>
          ) : (
            // La key reinicia la cantidad de prueba cuando cambia la forma.
            <VistaPrevia key={JSON.stringify(forma)} forma={forma} unidad={unidad} />
          )}
        </>
      )}

      {errorServidor && <p className="text-xs text-destructive">{errorServidor}</p>}
    </fieldset>
  );
}

function aTexto(forma: FormaPedido) {
  return {
    paso: String(forma.paso),
    minimo: String(forma.minimo),
    decimales: String(forma.decimales),
  };
}

function NumeroField({
  id,
  label,
  value,
  invalido,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  invalido: boolean;
  onChange: (valor: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        min={0}
        value={value}
        aria-invalid={invalido}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Así lo verá el cliente en "Tu pedido": nombre, pista y el mismo selector. */
function VistaPrevia({ forma, unidad }: { forma: FormaPedido; unidad: string }) {
  const [cantidad, setCantidad] = useState(forma.minimo);
  const pista = pistaForma(forma, unidad);

  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">Vista previa · así lo verá el cliente</p>
      <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">Producto de ejemplo</p>
          <p className="truncate text-xs text-muted-foreground">{pista || "Sin reglas especiales"}</p>
        </div>
        <SelectorCantidad
          cantidad={cantidad}
          forma={forma}
          producto="Producto de ejemplo"
          onCambiar={setCantidad}
        />
        {unidad && (
          <span className="w-12 shrink-0 text-xs text-muted-foreground uppercase">{unidad}</span>
        )}
      </div>
    </div>
  );
}
