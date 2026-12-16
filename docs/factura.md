# Factura fiscal con CAI

Pedidly emite la factura fiscal de un pedido despachado o entregado, con el
régimen de facturación del SAR basado en CAI (Código de Autorización de
Impresión).

> **Revisar con un contador antes de usarla con clientes reales.** El cálculo
> y los campos impresos siguen el reglamento de facturación, pero Pedidly no
> es un autoimpresor autorizado: cada empresa tiene que tramitar su CAI y
> confirmar con su contador que el formato cumple.

## Factura electrónica (2027)

El SAR empieza la factura electrónica el 6 de enero de 2027, por etapas y sin
fecha todavía para pequeñas y medianas empresas. Mientras a una empresa no le
toque, el CAI sigue vigente. Cuando le toque, los documentos pendientes del
rango dejan de servir y hay que reportarlos, así que conviene pedir rangos
pequeños.

Por eso el cálculo (`lib/domain/factura.ts`) y el caso de uso
(`lib/aplicacion/emitir-factura.ts`) no dependen del CAI: quien le da validez
al documento es un `EmisorFiscal`. Hoy es `emisorCaiSupabase` (número del
rango). Para la factura electrónica se agrega otro emisor que firme y envíe
el documento al SAR cuando se publiquen los formatos, sin tocar el resto.

## Flujo

1. **Facturas → Configurar facturación**: razón social, RTN, dirección,
   teléfono y correo de la empresa; si los precios del catálogo ya incluyen
   ISV; y los rangos que autorizó el SAR (CAI, establecimiento, punto de
   emisión, desde, hasta, fecha límite de emisión).
2. **Admin → Productos**: ISV de cada producto (15 %, 18 % o exento).
3. **Admin → Clientes**: RTN y razón social del cliente (opcionales).
4. **Despacho**: en un pedido despachado o entregado, "Facturar" abre la
   vista previa; se elige el rango, se confirma nombre y RTN del cliente
   (vacío = consumidor final) y, si aplica, los datos de exoneración.
5. **Factura**: vista, PDF y anulación (con motivo). Una factura no se edita:
   se anula y se emite otra; el número anulado queda registrado.

## Reglas

- Número: `establecimiento-punto-01-correlativo` (8 dígitos), por ejemplo
  `000-001-01-00000001`.
- `public.emitir_factura` bloquea el rango (`FOR UPDATE`), revisa que esté
  activo, vigente y con números, y guarda factura y detalle en una sola
  transacción: dos emisiones a la vez nunca reciben el mismo número.
- Un pedido tiene a lo sumo una factura vigente.
- La factura guarda una copia de los datos del emisor y del cliente: si
  después cambian, la factura emitida no cambia.
- ISV: 15 % general, 18 % y exento por producto. Cliente exonerado (con
  constancia): lo gravado pasa a "importe exonerado" y no lleva ISV.
- Se avisa cuando a un rango le queda el 10 % o menos, cuando se agota o
  cuando pasó su fecha límite.

## Lo que imprime

Emisor (razón social, nombre comercial, RTN, dirección, teléfono, correo),
"FACTURA", número, fecha, CAI, rango autorizado, fecha límite de emisión,
cliente y su RTN (o consumidor final), condición de pago, n.º de orden de
compra exenta, de constancia de exonerado y de registro de la SAG, detalle,
importes exonerado / exento / gravado 15 % / gravado 18 %, ISV 15 % y 18 %,
total, total en letras y "Original: Cliente · Copia: Emisor".

## Datos

Migración `supabase/migrations/20261218100001_factura_cai.sql`:
datos fiscales en `tenants`, `clientes.rtn` y `razon_social`,
`productos.tasa_isv`, tabla `rangos_cai` (RLS) y columnas fiscales en
`facturas` y `detalle_factura` (tablas de la migración 009, sin uso hasta
ahora). Sin la migración, la app sigue funcionando y Facturas avisa que falta.

## Código

- Dominio: `lib/domain/factura.ts`. Caso de uso: `lib/aplicacion/emitir-factura.ts`.
- Adaptador: `lib/infra/facturacion-supabase.ts`. Lecturas: `lib/data/facturacion.ts`.
- PDF: `lib/facturacion/pdf.ts`. Pantallas: `app/(dashboard)/facturas/`.
- Tests: `tests/factura.test.ts`.
