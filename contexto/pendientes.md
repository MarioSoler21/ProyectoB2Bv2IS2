# Pendientes

Ordenado por prioridad. Al terminar algo, sacarlo de acá y anotarlo en
`bitacora.md`.

_Última actualización: 2026-12-17_

## Brechas del reto M6–M9 (PDF del 2026-12-17, sección 7)
- [ ] `/api/health` profundo: `select 1` a Supabase con un tiempo máximo y
  503 si falla.
- [ ] `x-request-id` entre la app y el microservicio de IA, en los logs de los dos lados.
- [ ] Alerta por tasa de errores (más del 5 % en 15 min), no solo por caída.
- [ ] Caché de lecturas de la IA por SHA-256(archivo + versión de prompt + modelo).
- [ ] Registrar incidentes para medir el MTTR. Diagrama C4 nivel 3.
- [ ] Índices `pedido_items(producto_id)` y `pedidos(tenant_id, fecha_entrega)`;
  agregar `rtn` al filtro `SENSIBLE` del logger.

## Factura con CAI (rama `feat/factura-cai`)
- [ ] Aplicar `20261218100001_factura_cai.sql` en Supabase antes de mezclar
  (no se ejecutó en local).
- [ ] Revisión de un contador: campos impresos, exonerados, leyendas.
- [ ] Probar: datos fiscales, rango de prueba, ISV de productos, despachar
  un pedido, facturar, descargar PDF y anular.
- [ ] Al mezclar después de crédito (PR #52) hay conflictos esperables en
  `admin/clientes/actions.ts`, `permisos.ts`, menú, home, robots y contexto.
- [ ] Factura electrónica: cuando el SAR publique formatos y fechas, otro
  `EmisorFiscal` (firma, CAEE, envío en 24 h, JSON); inscribirse como
  prestador de servicios de emisión si Pedidly emite por terceros.
- [ ] Más adelante: notas de crédito y débito.

## Control de existencias (rama `feat/control-existencias-manual`)
- [x] `20261215100001_control_existencias.sql` aplicada (verificado 2026-12-11).
- [ ] Revisar duplicados en el catálogo ("Lomo de Cerdo" / "LOMO DE CERDO",
  4 "Pintura látex blanca"…) y desactivar los que sobren.

## Google Sheets (rama `feat/integraciones-logos-y-sheets`)
- [x] `20261214100001_integracion_sheets.sql` aplicada (verificado 2026-12-11).
- [ ] Probar con una hoja real: activar, pegar el script, ejecutar «instalar».

## Portada con dispositivos (PR #42, en producción)
- [ ] Recomprimir los videos del iPhone (hoy 5 y 8 MB) a ~1-2 MB.
- [ ] Opcional: rehacer las capturas de la laptop con datos de una empresa
  de demostración más vistosa si se quiere.
- [ ] Ya estaba antes: en 375 px el encabezado desborda 4 px (botón
  "Crear cuenta").

## Cartera del vendedor y Mi cuenta (PR #39, en producción)
- [ ] Supabase → Authentication → Sign In / Providers: activar "Allow
  manual linking" (sin eso, "Conectar Google" muestra un aviso).
- [ ] Activar Microsoft (azure) en Supabase si se quiere ese botón (hoy
  solo Google está activo).
- [ ] Probar con un vendedor real: cambiar contraseña y conectar Google.

## Integración con ERP (rama `feat/integracion-erp`)
- [x] `20261212100001_integracion_erp.sql` aplicada (el cron de ERP responde OK, 2026-12-10).
- [ ] `ERP_CREDENCIALES_CLAVE` en `.env.local` y en Vercel (2026-12-10). Se
  confirma al guardar la primera conexión ERP. No cambiarla después.
- [ ] Probar con un ERP real de cada tipo (sandbox de Business Central,
  base de prueba de Odoo, SAP B1 con certificado válido).
- [ ] Confirmar con un SAP real el nombre JSON `ItemPrices` (no figura en
  las páginas oficiales leídas).
- [ ] Opcional: existencias por bodega/almacén específico.

## Auditoría de UX (2026-12-10)
- [x] `20261210100001_limpiar_textos_null.sql` aplicada (verificado 2026-12-11:
  no quedan textos "null" en clientes).
- [x] `20261213100001_condiciones_por_cliente.sql` aplicada (verificado 2026-12-11).
- [ ] Siguientes de la auditoría: fusionar duplicados (clientes, productos,
  categorías), total y productos en tarjetas de Despacho, carrito móvil
  (nombres en 2 líneas, deshacer ✕), login (sin "Microsoft", recuperar
  contraseña), fechas dd/mm en Descargas, ocultar "Modo de prueba".

## Recordatorios por SMS (rama `feat/recordatorios-sms`)
- [x] `20261211100001_recordatorios_sms.sql` aplicada (verificado 2026-12-11).
- [x] `CRON_SECRET` en GitHub, Vercel y `.env.local` (verificado 2026-12-10).
- [ ] El `CRON_SECRET` actual es de prueba: cambiarlo por uno al azar (en los
  tres lugares a la vez) antes de tener clientes reales.
- [ ] Probar en modo simulado (Configuración → encender → ver "Simulado").
- [ ] Twilio con sandbox de WhatsApp (`join` desde cada celular de prueba);
  `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM=+14155238886` en Vercel y `.env.local`.
  Para clientes reales: remitente WhatsApp Business aprobado y el recordatorio como plantilla (`ContentSid`)
  (al 2026-12-11 siguen vacías: sin eso no sale ningún SMS).
- [ ] Twilio pagado → plantilla "Hola {{1}}, hoy es tu día de pedido con {{2}}. Haz tu pedido aquí: {{3}}" (Utility) aprobada → `TWILIO_CONTENT_SID=HX…` en Vercel y redeploy.
- [x] WhatsApp como canal de los recordatorios (PR #56). Falta: reintentar los fallidos.

## Entrega de Ingeniería de Software II (auditoría 2026-12-10)
- [x] SonarCloud: las 8 vulnerabilidades y 2 smells corregidos en PR
  `feat/cumplimiento-is2`. Falta confirmar el gate en OK después del merge.
- [ ] Redesplegar el microservicio en Render (cambió el `Dockerfile` y `main.ts`).
- [x] `docs/bitacora-ia.md` con SHAs `550576b`, `10cd9f2`, `e467aff` + caso SSRF.
- [x] Presentación HTML en `public/presentacion.html` (8 secciones, ~1350
  palabras, 3 SVG, demo en 4 pasos).
- [ ] Mergear el PR de `docs/entrega-is2` (README, C4, evidencias, reflexión).
- [ ] Presentación: llenar cliente real y contacto (autor ya está). Las
  credenciales del usuario demo (`demo@pedidly.app`) van solo en el formulario.
- [ ] Reescribir `docs/reflexion-final.md` con palabras propias (hoy borrador).
- [x] Branch protection en `main` (2026-12-10): PR obligatorio + check
  "Lint, tipos, tests y build", sin aprobaciones y sin bypass. Las notas de
  `contexto/` también van por rama y PR.
- [x] Observabilidad: logs JSON (`lib/observabilidad/log.ts`), `medir()` en
  pedidos, Speed Insights + Analytics y `monitor.yml` (ver `docs/observabilidad.md`).
- [x] Speed Insights (ya estaba) y Web Analytics activados en Vercel; Monitor
  ejecutado a mano en verde (2026-12-10).
- [ ] Activar avisos de workflows que fallan en GitHub (Settings →
  Notifications → Actions) para recibir la alerta del Monitor.
- [ ] Los próximos 2 o más commits que corrijan algo propuesto por la IA deben
  decir "IA" en el mensaje (la plataforma busca con `git log --grep="IA"`).
- [ ] Separar "Opciones consideradas" en cada ADR.
- [ ] La suscripción de la empresa demo (tenant 8) vence el 9-ene-2027:
  extenderla si se evalúa después.
- [ ] Opcional: E2E con Playwright; renombrar ADRs a `ADR-001-…`; regenerar
  `db-export.json` si se entrega después del 17/01/2027.

## Fotos y catálogo del portal (en producción desde PR #19 y #20)
- [x] Migración `20261209100001_imagenes_productos.sql` aplicada.
- [x] Microservicio redesplegado en Render y app en Vercel; probado en
  producción (portal, búsqueda con errores de tipeo, importación PDF con fotos).
- [ ] Probar el portal en ancho de celular (el redimensionado del navegador no
  se aplicó en la prueba) y quitar la foto de prueba "ARROZ" de ALM-016 en la
  ferretería de prueba.
- [ ] El servidor `next dev` local fallaba en rutas dinámicas con "Jest worker
  encountered 2 child process exceptions" (poca memoria libre): reiniciarlo.
- [ ] Fotos de importaciones canceladas quedan en Storage sin uso: limpiar
  cada tanto (archivos de `productos/tenant-*` sin producto que los use).
- [ ] Opcional: subir varias fotos sueltas y que la IA las asigne por
  producto; foto en las líneas del pedido y en el diálogo de despacho.

## Portada (en `main`)
- [ ] Decidir si registro/login/importar pasan también al azul marino
  (hoy azul/morado de `.tema-entrada`).
- [ ] Revisar en celular. Opcional: capturas reales del panel en vez del
  dibujo, testimonios cuando haya clientes.

## Dominio www.pedidly.app (configurado 2026-12-09)
- [ ] Probar login con Google en www.pedidly.app y agregar `pedidly.app`
  como dominio autorizado en la pantalla de consentimiento de Google.
- [ ] Si Vercel sigue mostrando "Proxy Status Unknown" en `www`, darle ↻
  (el sitio responde bien).

## Importación múltiple (en `main`)
- [ ] Usuarios sin correo (bodega con PIN) se vuelven a crear en cada
  importación: deduplicar por nombre (ya pasaba antes).
- [ ] Clientes: la IA puede variar el nombre ("Juan Pérez" vs "Maestro de obra
  Juan Pérez") y se crea otro cliente; pedirle nombres literales o comparar
  por teléfono.

## Rendimiento (diagnóstico 2026-12-09)
- [ ] Índices: `pedido_items(pedido_id)`, `pedido_items(producto_id)`,
  `pedidos(tenant_id, fecha_entrega)`, `pedidos(tenant_id, cliente_id,
  created_at desc)` (confirmar con EXPLAIN).
- [ ] `/descargas`: filtrar por rango en el servidor (tope 90 días) y jsPDF
  con `import()` dinámico.
- [ ] Despacho: acotar pendientes viejos, arreglar tope 600 ascendente, no
  revalidar todo el tablero por clic, no embeber el producto por ítem.
- [ ] Dashboard: agregados en SQL/RPC. Paginación en admin (corte silencioso
  de 1000 filas).
- [ ] Limpieza: quitar react-query, `react-hook-form`, `@hookform/resolvers`,
  `lib/supabase/client.ts`, `coverage/` del índice, `image*.png`; declarar
  `server-only`; unificar formateador de moneda.

## Pedido de la distribuidora
- [~] **Ver los productos en lista al armar un pedido.** Hecho en el portal
  del cliente (catálogo con fotos, rama `feat/imagenes-catalogo`). Falta en
  "Mis clientes" y el diálogo de despacho, que siguen con el buscador.

## Para presentar (login con Google / Microsoft)
- [~] Google encendido en Supabase con el Client ID (2026-12-09). Falta
  **guardar el Client Secret** (hoy da "missing OAuth secret"). El cliente de
  Google Cloud está en modo prueba, agregar como usuarios de prueba los
  correos de la demo.
- [ ] Microsoft: registrar la app en Entra (cuentas personales y de trabajo),
  callback `https://kgnhbsojlszuwmgxpwmd.supabase.co/auth/v1/callback`, y
  activar Azure en Supabase. Mientras tanto se puede ocultar el botón con
  `NEXT_PUBLIC_OAUTH_PROVEEDORES=google`.
- [ ] Probar en el navegador: Google nuevo → registro → pago → bienvenida;
  usuario existente con Google → su panel; cancelar → aviso en login.

## Urgente (bloquea lo ya hecho)
- [x] ~~Desplegar el microservicio de IA en producción~~ (Render, probado
  2026-12-09; al cambiar el microservicio, redeploy manual en Render).
  Plan gratis de Gemini: Google puede usar lo enviado y tiene límite por
  minuto/día; antes de clientes reales, plan pago o avisarlo.
  Pendiente de la IA: `.xls` viejo y `.doc` no se leen; catálogos de más de
  ~1.500 productos pueden pasar el tope de salida.
- [ ] Entrar en producción con un usuario real (login, cambiar de sección,
  cerrar sesión; `/` con sesión abre el panel). `pdx1` ya confirmado.
- [ ] Probar lo que falta del ciclo: deshacer un despacho (vuelve el stock),
  editar pedido (precio + historial), crear usuario con PIN. Registro → pago →
  bienvenida → importar con IA → pedido → despacho ya se probó (2026-12-09).
- [ ] Vista móvil del formulario de pedido del vendedor (no se pudo achicar
  la ventana de Chrome en la prueba).
- [ ] Borrar, si ya no sirve, la empresa de prueba "Ferretería Arcoíris
  (prueba)" (tenant 8) y sus 9 usuarios `@arcoiris.example`/`@pedidly.test`.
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
