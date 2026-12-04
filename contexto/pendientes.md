# Pendientes

Ordenado por prioridad. Al terminar algo, sacarlo de acá y anotarlo en
`bitacora.md`.

_Última actualización: 2026-12-04_

## Urgente (bloquea lo ya hecho)
- [ ] **Forma de pedir, fase 1** (rama `feat/forma-pedido-fase1`): aplicar
  `20261204100001_forma_pedido.sql` en Supabase, abrir el PR y probar en
  admin: elegir una plantilla en una categoría y en un producto, mirar la
  vista previa, guardar y comprobar que el portal y "Mis clientes → Nuevo
  pedido" la respeten. Sin la migración no se rompe nada, pero la forma no
  se guarda.
- [ ] **Poner `GEMINI_API_KEY`** en `.env.local` (y en Vercel) para la
  lectura de catálogos con IA; probar con un PDF, un Word y un Excel reales.
  Plan gratis: Google puede usar lo enviado para mejorar sus modelos y tiene
  límite por minuto/día; antes de clientes reales, pasar a plan pago o
  avisarlo en los términos.
  Pendiente de la IA: `.xls` viejo y `.doc` no se leen (pedir guardarlos
  como `.xlsx`/`.docx`); catálogos de más de ~1.500 productos pueden pasar
  el tope de salida (dividir archivo, o leer por partes).
- [ ] **Aplicar `20261130100001_alta_suscripcion_importacion.sql`** (después
  de las dos de abajo: usa `registrar_movimiento_stock`). Sin ella no
  funcionan /registro, el pago ni la importación (la app no bloquea a nadie
  mientras tanto). Después probar: registro → pago simulado → bienvenida →
  importar equipo, productos y clientes → panel; y que DIBSA siga entrando
  directo.
- [ ] Revisar y mergear el **PR #4** (`feat/alta-suscripcion-carga-csv` →
  `main`). Incluye también el commit de `feat/evaluacion-correcciones`, así
  que mergeando #4 entran las dos cosas.
- [ ] **Aplicar en Supabase `20261127100002_usuarios_acceso.sql` y
  `20261127100003_ciclo_pedido_inventario.sql`** (SQL Editor). Sin ellas
  Admin → Usuarios da error 500 y fallan los cambios de estado en despacho y
  los movimientos de stock.
- [ ] Después de migrar, probar en el navegador: ciclo de despacho completo,
  deshacer, que baje y vuelva el stock, editar pedido (precio + historial),
  crear usuario con correo y PIN, movimientos de stock, dashboard.
- [ ] Descartar la rama `feat/vendedor-en-pedido` (quedó dentro de
  `feat/evaluacion-correcciones`).
- [ ] **Asignar vendedor a cada cliente** en Admin → Clientes.
- [ ] Abrir el PR de la rama `chore/fake-login-branding-y-docs`.

## Roadmap comercial (de `revision-comercial.md`)
1. [x] ~~Vendedor en el pedido y cartera por vendedor~~ (rama
   `feat/evaluacion-correcciones`).
2. [ ] **Crédito y cuentas por cobrar**: límite y plazo por cliente, saldo,
   antigüedad (0-7, 8-15, 16-30, +30), bloqueo de pedidos a morosos con
   autorización del admin. Base: tablas `facturas` y `pagos` (migración 009).
3. [~] **Inventario automático**: ~~salida al despachar, entradas y
   ajustes~~ (hecho en `feat/evaluacion-correcciones`). Falta: no aceptar
   pedidos sin stock y un historial de movimientos por producto.
4. [ ] **Listas de precios** por tipo de cliente / volumen / contrato, con
   vigencia. Base: `clientes.tipo_cliente`.
5. [ ] **Factura SAR**: CAI, rango autorizado, fecha límite, RTN del cliente,
   producto exento/gravado.
6. [ ] **Avisos por WhatsApp**: pedido confirmado, despachado, saldo vencido.
7. [ ] Guardar el costo en `pedido_items` al vender (para margen histórico) y
   reporte de margen por producto/cliente/vendedor/ruta.
8. [ ] Metas y comisiones por vendedor (ya posible con `pedidos.vendedor_id`).

## Forma de pedir (nuevo rumbo multi-rubro, ver decisiones 2026-12-04)
- [x] ~~Fase 1: reglas de cantidad por categoría y producto~~ (rama
  `feat/forma-pedido-fase1`).
- [ ] Fase 2: opciones por línea (lista del admin y nota libre) guardadas en
  `pedido_items`. El mismo producto con otra opción es otra línea (hoy
  `lineasSchema` rechaza productos repetidos). Agrupar en pantalla las
  presentaciones de líquidos. Actualizar despacho, edición de pedidos y la
  sugerencia del último pedido.
- [ ] Fase 3: peso real en despacho y recálculo del total y del stock.
- [ ] Fase 4: plantillas por rubro al registrarse.
- [ ] Pendientes chicos: mostrar en Admin → Productos qué productos tienen
  forma propia; que la importación CSV/IA acepte la forma de pedir.

## Alta y suscripción (siguientes pasos)
- [ ] Pasarela de pago real (hoy el pago es simulado; en producción está
  apagado salvo `PAGO_SIMULADO_ENABLED=true`). Punto de entrada:
  `app/suscripcion/actions.ts`.
- [ ] Aplicar los límites de usuarios por plan (se muestran, no se aplican).
- [ ] Confirmar el correo en el registro (hoy se crea confirmado) y poner
  límite de intentos / captcha en /registro.
- [ ] Bloquear también el portal del cliente (/pedidos/[token]) si la
  mensualidad de la empresa está vencida.
- [ ] Aviso antes del vencimiento (correo o banner en el panel).

## Mejoras chicas detectadas
- [ ] El pedido del vendedor no guarda `fecha_entrega`: agregar selector de
  día como el del portal.
- [ ] Accesibilidad: los `Input` que usan `Field` no asocian el mensaje de
  error (`aria-describedby`); las celdas con "—" en Admin → Clientes (contacto,
  zona, tipo) deberían leerse con texto para lector de pantalla.
- [ ] La anulación de pedidos debería pedir un motivo; los cambios de precio
  del catálogo no dejan registro (las ediciones de pedidos ya sí).
- [ ] Login por PIN para bodega (ya existe `verificar_pin_usuario`).
- [ ] Reemplazar el login fake por Supabase Auth real en producción.
- [ ] Ampliar los tests (hoy `tests/preparar-importacion.test.ts` y
  `tests/lector-csv.test.ts`, `npm test`).
- [ ] CSP: hoy usa `'unsafe-inline'` en scripts; pasar a nonces en `proxy.ts`
  si se quiere una CSP estricta (ver guía de CSP de Next).
