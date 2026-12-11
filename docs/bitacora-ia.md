# Bitácora de uso de IA

Pedidly se construyó con ayuda de un asistente de IA (Claude Code) para escribir
código, tests y documentación. La regla de trabajo fue el principio 12 del
curso: **la IA propone, el ingeniero dispone**. Todo cambio pasó por una rama,
un pull request, el pipeline de CI (lint, tipos, tests y build) y una prueba en
la app antes de entrar a `main`.

Abajo están casos reales en los que lo que propuso la IA **estaba mal y se
corrigió**. Cada uno tiene su commit en el historial y un test que impide que
el error vuelva.

| # | Commit | PR | Área | Qué hacía mal lo propuesto por la IA |
|---|--------|----|------|--------------------------------------|
| 1 | [`e467aff`](https://github.com/MarioSoler21/ProyectoB2Bv2IS2/commit/e467aff0ab85161b215519b72e6fb0ea672d7357) | #18 | Importación | Leía `"4.500"` como 4,5 en vez de 4500 |
| 2 | [`10cd9f2`](https://github.com/MarioSoler21/ProyectoB2Bv2IS2/commit/10cd9f2d6cd10bd7552141585ed35a5c93614cd7) | #20 | Búsqueda del portal | Buscando "cemnto" salían primero Arena y Cal |
| 3 | [`550576b`](https://github.com/MarioSoler21/ProyectoB2Bv2IS2/commit/550576b8a42683ebe8a5d6cc7c35ca3646f1aa38) | #23 | Búsqueda del portal | Buscando "arena" aparecía "COSTILLA BRISKET INDIANA" |
| 4 | este PR (`feat/cumplimiento-is2`) | — | Microservicio de IA | Armaba una URL con lo que mandaba el cliente (SSRF) |

---

## Caso 1 — "4.500" no es 4,5 (`e467aff`)

**Contexto.** El importador lee catálogos de proveedores (Excel, PDF, CSV) y
convierte precios y cantidades a número con `leerNumero` en
`lib/importacion/csv.ts`.

**Lo que propuso la IA.** Una función que reconocía la coma decimal
(`"191,10"`) y la mezcla de separadores (`"1.250,50"`), pero que trataba
cualquier punto suelto como decimal.

**El problema.** Gemini y algunos Excel exportan los miles con punto, así que
un precio de **L 4.500** se leía como **L 4,50**. Un error así no rompe nada a
la vista y deja precios mil veces más bajos.

**La corrección.** Un punto seguido de grupos de exactamente 3 dígitos se lee
como separador de miles (`"4.500"` → 4500, `"1.250.000"` → 1250000). Los casos
`"0.500"`, `"4.5"` y `"191.10"` siguen siendo decimales. Quedó cubierto en
`tests/lector-csv.test.ts`.

**Lección.** La IA generalizó desde el formato de EE. UU. En Honduras los dos
formatos conviven, y el caso límite solo apareció con datos reales.

## Caso 2 — el nombre pesa más que la categoría (`10cd9f2`)

**Contexto.** El portal del cliente tiene un buscador que tolera errores de
tipeo (`lib/portal/busqueda.ts`, distancia de edición).

**Lo que propuso la IA.** Buscar cada palabra en el nombre, el código y la
categoría del producto, todo con el mismo peso.

**El problema.** Buscando "cemnto" (con error de tipeo), los primeros
resultados eran **Arena** y **Cal**. Coincidían por su categoría "Cemento y
agregados" con el mismo puntaje que los cementos de verdad y, como empataban,
ganaba el orden alfabético.

**La corrección.** Una coincidencia que solo está en la categoría vale la
mitad (`PESO_CATEGORIA = 0.5`). Ahora salen primero los cementos y después el
resto de la categoría. Quedó cubierto en `tests/busqueda-productos.test.ts`.

## Caso 3 — una abreviatura tiene que estar en una sola palabra (`550576b`)

**Lo que propuso la IA.** Como respaldo, aceptar abreviaturas ("arz" →
arroz): si las letras de lo buscado aparecen en orden en el nombre, el
producto coincide.

**El problema.** Buscando **"arena"** aparecía **"COSTILLA BRISKET INDIANA"**:
las letras a-r-e-n-a están en orden, pero repartidas entre tres palabras
(cost**i**ll**a** b**r**isk**e**t i**n**di**a**na). Un cliente de ferretería
vería carne en su catálogo.

**La corrección.** La abreviatura tiene que caber dentro de **una** palabra del
nombre o código que empiece con la misma letra ("cmto" → cemento, "arz" →
arroz). Hay un test con este mismo caso.

## Caso 4 — SSRF en el microservicio (este PR)

**Lo que propuso la IA.** En `servicios/importacion-ia/src/main.ts`, convertir
la petición de Node a un `Request` estándar con
`` new Request(`http://localhost${req.url}`) ``.

**El problema.** SonarCloud lo marcó como vulnerabilidad (regla S5144,
Server-Side Request Forgery): la URL se arma con un dato que controla el
cliente. El quality gate quedó en ERROR.

**La corrección.** La URL interna se arma solo con las rutas conocidas
(`/salud`, `/v1/lecturas`); cualquier otra va a `/no-encontrada` y responde
404. Se probó levantando el servicio: `/salud` responde 200, una ruta
inventada da 404 y `/v1/lecturas` sin token da 401.

---

## Cómo se trabajó con la IA

- **Contexto escrito.** La carpeta `contexto/` (bitácora, decisiones,
  pendientes) le da a cada sesión nueva el estado del proyecto. Así no repite
  decisiones ya descartadas.
- **Nada directo a `main`.** Cada cambio va en rama y PR, y el CI tiene que
  quedar en verde.
- **Tests primero en los errores.** Cada corrección de arriba agregó un test
  con el caso real que falló.
- **Revisión externa.** SonarCloud y el CI revisan lo que escribe la IA con
  los mismos criterios que el código escrito a mano (caso 4).
- **Probar la app, no solo los tests.** Los casos 1 a 3 aparecieron usando
  la app con datos de verdad; los tests que había escrito la IA pasaban.
- **El commit dice cuándo se corrigió a la IA.** Los mensajes de los casos 1
  a 3 describen el error pero no dicen que venía de la IA; el vínculo está en
  esta tabla. Desde el 10-dic-2026, cada commit que corrige o rechaza algo
  propuesto por la IA lo dice en el mensaje (por ejemplo
  `fix(x): la IA proponía …; se corrige a …`), para que aparezca con
  `git log --grep="IA"`.
