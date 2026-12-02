# ADR-2: Importación inicial con lector CSV propio donde la IA propone y la persona confirma

## Estado

Aceptado

## Contexto

Una distribuidora nueva necesita cargar de entrada su equipo, su catálogo
(cientos o miles de productos) y su cartera de clientes. Esos datos los tiene
en Excel exportado en español (separador `;`, coma decimal, `L 25`), en un CSV
de otro sistema con otras columnas, o en un PDF o Word con la lista de
precios. Cargar todo a mano no es viable, y un error de lectura (por ejemplo
`1.234,50` leído como `1.234`) mete precios equivocados sin que nadie lo note.

## Decisión

1. **Un formato único: el CSV de la plantilla.** Cada tipo (`usuarios`,
   `productos`, `clientes`) declara sus columnas, alias de encabezados y
   reglas en `lib/importacion/tipos.ts` (`DEFINICIONES`).
2. **Lector CSV propio, sin dependencias** (`lib/importacion/csv.ts`): detecta
   `;`, `,` o tabulador, BOM, comillas y números con moneda o separador de
   miles. Corre igual en el navegador y en el servidor.
3. **La IA solo propone.** Si el archivo es PDF, Word, Excel o un CSV con
   otras columnas, `lib/importacion/ia.ts` lo manda a Google Gemini y recibe
   **un CSV con las columnas de la plantilla**. No inventa precios: si falta
   el precio, la fila sale con error visible.
4. **La persona confirma.** Todo pasa por la misma vista previa
   (`prepararImportacion`), que muestra filas válidas, errores con el número
   de fila de Excel y repetidas. Nada se guarda hasta tocar "Guardar".
5. **El servidor no confía en el navegador.** `validarFilas` vuelve a validar
   con zod y las funciones de Postgres `importar_productos` e
   `importar_clientes` guardan todo o nada; reimportar actualiza por SKU o
   nombre del negocio en lugar de duplicar (`lib/importacion/acciones.ts`).

## Consecuencias

**Positivas**

- Un solo camino de validación para CSV manual y para lo que lee la IA: las
  reglas viven en un lugar y están cubiertas por tests
  (`tests/preparar-importacion.test.ts`, `tests/lector-csv.test.ts`).
- El usuario puede subir el archivo que ya tiene; la IA ahorra el trabajo de
  reacomodar columnas, pero no decide sola qué se guarda.
- Sin dependencia de una librería de CSV: el mismo código funciona en el
  navegador (vista previa instantánea) y en el servidor.
- Reimportar es seguro: actualiza en lugar de duplicar, y una carga a medias
  no deja datos inconsistentes.

**Negativas**

- Mantener un lector CSV propio: los casos raros los tenemos que cubrir
  nosotros (por ejemplo `"4.500"` hoy se lee como 4.5, no como 4500).
- Dependencia de Gemini para PDF, Word y Excel: el plan gratis tiene límites
  por minuto y día y Google puede usar lo enviado; antes de clientes reales
  hay que pasar a plan pago o avisarlo en los términos.
- Formatos viejos `.xls` y `.doc` no se leen, y catálogos de más de ~1.500
  productos pueden superar el límite de salida del modelo.
- El equipo (usuarios) se crea fila por fila, porque Supabase Auth no es
  transaccional: una carga puede quedar a medias.
