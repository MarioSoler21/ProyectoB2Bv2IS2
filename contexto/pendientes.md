# Pendientes

Ordenado por prioridad. Al terminar algo, sacarlo de acá y anotarlo en
`bitacora.md`.

_Última actualización: 2026-12-09_

## Pedido de la distribuidora
- [ ] **Ver los productos en lista al armar un pedido.** Hoy
  `components/pedido/buscador-productos.tsx` solo funciona escribiendo nombre
  o código. Agregar la opción "Buscar / Ver lista" con todo el catálogo
  (idealmente por categoría) y botón de agregar, sin quitar el buscador.

## Para presentar (login con Google / Microsoft)
- [ ] Activar Google en Supabase → Sign In / Providers con el Client ID
  `869997241073-jgh5nhvd0qdsntlrchaj2t3tbqiqe0q3.apps.googleusercontent.com`
  y el secreto que guardó Mario (cliente "Pedidly web", proyecto "Pedidly" de
  Google Cloud, en modo prueba: agregar como usuarios de prueba los correos
  de la demo).
- [ ] Microsoft: registrar la app en Entra (cuentas personales y de trabajo),
  callback `https://kgnhbsojlszuwmgxpwmd.supabase.co/auth/v1/callback`, y
  activar Azure en Supabase. Mientras tanto se puede ocultar el botón con
  `NEXT_PUBLIC_OAUTH_PROVEEDORES=google`.
- [ ] Probar en el navegador: Google nuevo → registro → pago → bienvenida;
  usuario existente con Google → su panel; cancelar → aviso en login.

## Urgente (bloquea lo ya hecho)
- [ ] Tras el deploy de `fix/rendimiento-y-ux`: confirmar que `X-Vercel-Id`
  de `/api/health` dice `pdx1` y entrar con un usuario real (login, cambiar de
  sección, cerrar sesión; `/` con sesión abre el panel).
- [ ] **Probar la lectura con IA desde la app** con un PDF, un Word y un Excel
  reales. El microservicio ya está configurado y probado en local con
  Gemini (clave y token en `.env`, solo en la máquina de Mario).
  Ojo: Gemini devolvió precios con punto de miles ("4.500"); revisar que la
  vista previa los entienda como 4500 o normalizarlos en `filas.ts`.
  En producción: desplegar el servicio aparte (Dockerfile) y poner las
  variables en Vercel. Plan gratis de Gemini: Google puede usar lo enviado y
  tiene límite por minuto/día; antes de clientes reales, plan pago o avisarlo.
  Pendiente de la IA: `.xls` viejo y `.doc` no se leen; catálogos de más de
  ~1.500 productos pueden pasar el tope de salida.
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

## Alta y suscripción (siguientes pasos)
- [ ] Pasarela de pago real (hoy el pago es simulado y está encendido
  por defecto; al tener pasarela, apagarlo con `PAGO_SIMULADO_ENABLED=false`). Punto de entrada:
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
