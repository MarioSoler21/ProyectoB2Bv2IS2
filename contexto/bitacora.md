# Bitácora

Lo más nuevo arriba. Cada entrada: qué se pidió → qué se hizo → cómo quedó.

---

## 2026-12-18

### WhatsApp con plantilla aprobada (PR #57, en main)
- **Pedido:** que la prueba de WhatsApp funcione (opción 2: plantillas).
- **Qué pasó:** Twilio devolvía 21654 "ContentSid Required". La cuenta es de
  prueba en la consola nueva (1console.twilio.com): el número de pruebas es
  +1 737 250 8034 (no el +1 415 523 8886 viejo) y solo admite plantillas.
  En Vercel quedaron TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN y
  TWILIO_FROM=+17372508034 (Production). El 8921-5787 hizo `join twilio-trial`.
- **Hecho:** `TWILIO_CONTENT_SID` opcional: con él sale ContentSid +
  ContentVariables {1 negocio, 2 empresa, 3 enlace}. 150/150 tests.
- **Bloqueo:** crear la plantilla (Content Template Builder) pide pasar la
  cuenta de Twilio a pagada. Hasta eso, la prueba sigue dando 21654.

### Recordatorios por WhatsApp en vez de SMS (PR #56, en main)
- **Pedido:** probar WhatsApp desde la app; "haz lo de whatsapp en vez de sms".
- **Hecho:** el adaptador de Twilio pasó a `lib/infra/mensajeria-twilio.ts` y
  manda por WhatsApp por defecto (`whatsapp:` en To/From);
  `RECORDATORIOS_CANAL=sms` vuelve al SMS. Por WhatsApp se conservan las
  tildes. Nuevo "Probar el WhatsApp" en Admin → Configuración (manda al
  instante a un celular, no queda en el historial). Doc renombrado a
  `docs/recordatorios.md` con los pasos del sandbox.
- **Cómo quedó:** 149/149 tests, eslint y tsc limpios. Mergeado en main
  (08f1510) y desplegado en Vercel. Twilio sigue sin credenciales: hasta cargarlas, todo es simulado.

### Modal de editar pedido desbordado (PR #54, en main)
- **Pedido:** en Despacho, el modal del pedido se salía por la derecha y
  las Notas quedaban tapadas por el pie.
- **Causa:** el scroll estaba en un `<fieldset>`, que mide al menos lo que
  su contenido (`min-inline-size: min-content`). Un SKU largo lo ensanchaba
  y dejaba de hacer scroll.
- **Hecho:** el scroll pasa a un `div` con `min-w-0` y el fieldset queda
  adentro (solo para deshabilitar). El SKU se corta con `…`
  (`lineas-pedido.tsx`). CI en verde; se probó con una reproducción mínima
  en el navegador, no en la app con sesión iniciada.

### Raíz ordenada en carpetas (PR #55, en main)
- En git: `diagramas-presentacion/` → `docs/diagramas/`,
  `README-arquitectura.md` → `docs/arquitectura-multitenant.md`,
  `CONTEXTO-SESION.md` e `image.png` → `docs/historial/`. README con mapa de
  carpetas.
- Solo en la PC (`/local/`, en `.gitignore`): `entrega-is2/informes` (los 3
  PDF de cumplimiento), `entrega-is2/guia-curso`, `entrega-is2/capturas`,
  `logos/` (Pedidly y DIBSA), `capturas/` y `sql/pendientes_produccion.sql`.
- `main` se fusionó en `feat/factura-cai` (sin conflictos).

---

## 2026-12-17

### PDF: temas del reto (M6–M9) aplicados a Pedidly
- **Pedido:** seguir el informe de cumplimiento con los temas del reto
  (patrones, arquitectura limpia, C4, colas/idempotencia, caché, PWA,
  serverless, DORA, observabilidad, cabeceras, datos personales, IA).
- **Hecho:** `Pedidly — Temas del reto M6–M9 aplicados.pdf` en la raíz (sin
  commitear, 9 págs.). Cada tema con el archivo donde se ve, el estado y una
  respuesta de examen. Resultado: 37 temas cumplen, 11 a medias y 4 faltan
  (trazas, alertas por porcentaje, MTTR y caché de respuestas de la IA).
  Se verificó que `main` ya está protegida (exige el check del CI). DORA
  sacado de GitHub: 47 PRs en 21 días, tasa de fallos de alrededor del 10 %.

---

## 2026-12-16

### Factura fiscal con CAI
- **Pedido:** PR 3 de 3 para salir al mercado. Antes de programar se revisó
  la factura electrónica del SAR (desde el 6 de enero de 2027, por etapas;
  el CAI sigue mientras a la empresa no le toque). El usuario eligió "CAI
  ahora, adaptable".
- **Hecho (rama `feat/factura-cai`):** sección Facturas (solo admin):
  configurar datos fiscales y rangos CAI, emitir desde Despacho (pedido
  despachado o entregado) con vista previa, ver, PDF y anular con motivo.
  ISV 15 %/18 %/exento por producto, RTN y razón social del cliente,
  exonerados, total en letras. Número asignado en la base con el rango
  bloqueado (`emitir_factura`). El emisor es un puerto (`EmisorFiscal`) para
  cambiarlo por la factura electrónica. Migración
  `20261218100001_factura_cai.sql`, `docs/factura.md`,
  `tests/factura.test.ts` (161 tests en verde, build ok). La migración no se
  pudo ejecutar en local (Docker apagado).

### Presentación del producto (requisito 14 de IS2)
- **Pedido:** un HTML autocontenido que venda y explique Pedidly (8 secciones,
  ≥3 visuales, ≥700 palabras, responsive, enlaces y código de verificación).
- **Hecho (rama `docs/presentacion-verificacion`):** `public/presentacion.html`
  ya cumplía casi todo (8 secciones, 3 SVG inline, sin CSS/JS externo,
  viewport, enlaces a www.pedidly.app y al repo). Se le agregó el código de
  verificación del curso (meta tag y sección Autor) y se actualizaron las
  cifras (45 PRs fusionados, 148 tests).
- **URL:** https://www.pedidly.app/presentacion.html (después del merge).

---

## 2026-12-11

### Portada con integraciones, sin stock y precios por producto/cliente
- **Pedido:** (1) en la portada, la integración con los ERP con sus logos;
  (2) quitar stock/unidades/disponible: vale si el producto está activo;
  (3) desde el producto, que admin o vendedor elijan qué clientes lo ven y a
  qué precio.
- **Hecho (rama `feat/portada-integraciones`):**
  - Portada: sección `#integraciones` (SAP B1, Odoo, Business Central,
    Google Sheets) en placas blancas + enlace en el menú.
  - Stock fuera de la app: `estadosDeEmpresa` devuelve siempre «disponible»;
    se quitaron columna/botones de stock y «disponible» en Admin → Productos,
    el campo «Stock mín.», la alerta de stock del Dashboard, el bloque
    «Control de existencias» de Configuración y la columna Stock del pedido
    del vendedor. Las columnas en la base quedan (sin migración).
  - Nuevo permiso `precios_por_cliente` (admin, vendedor) y sección
    `/productos` (en el menú solo del vendedor; el admin entra desde Admin →
    Productos → «Clientes»). `/productos/[id]`: interruptor «lo ve» y precio
    especial por cliente; el vendedor solo ve y guarda su cartera. Guarda en
    `cliente_productos` (la misma tabla de las condiciones por cliente).
  - Probado en local (vendedor en celular y escritorio, admin en
    escritorio) sin guardar nada en la base.

### Google Sheets: hoja de ejemplo y código con colores
- **Pedido:** armar una hoja de inventario de ejemplo que funcione con la
  app, ponerle captura grande en Integraciones → Google Sheets y que el
  código de Apps Script tenga colores y se entienda.
- **Hecho (rama `feat/sheets-ejemplo-y-codigo`):**
  - Hoja de Google del usuario llenada con 15 productos de ejemplo
    (encabezados Código, Nombre, Categoría, Unidad, Precio, Existencias,
    Activo; colores alternos, fila 1 fija). Captura en
    `public/integraciones/sheets-ejemplo.png`, mostrada grande en la sección
    con «Ver en grande».
  - Código con resaltado de sintaxis propio (`lib/integraciones/resaltar-js.ts`,
    sin dependencias) en un bloque oscuro con leyenda de colores; reemplaza al
    textarea (sigue enfocable y desplazable con teclado, y se copia igual).
  - El script ahora tiene secciones numeradas (1. tus datos … 5. menú).
  - Tests: `tests/resaltar-js.test.ts`.
  - Falta: en la hoja real, pegar el script con el token de la empresa y
    ejecutar «instalar» (pide permisos de Google al dueño de la hoja).

### Claves nuevas de Supabase y migraciones verificadas
- **Pedido:** el usuario cambió el `.env.local` (claves nuevas de Supabase)
  y pidió entender qué pasó.
- **Hecho:** el `.env.local` usa el formato nuevo de claves de Supabase
  (publishable / secret) en `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`; el código y
  `@supabase/supabase-js` 2.114 funcionan con ellas sin cambios. Se verificó
  con lecturas que las 5 migraciones pendientes ya están aplicadas
  (limpiar_textos_null, recordatorios_sms, condiciones_por_cliente,
  integracion_sheets, control_existencias) y que producción responde con lo
  que tiene Vercel. Twilio sigue sin configurar.
- La carpeta principal quedó en `main` (la rama del ERP ya estaba mergeada).

## 2026-12-10

### Control de existencias manual (disponible / agotado)
- **Pedido:** el panel "Stock bajo" del dashboard mostraba casi todo en 0 o
  negativo porque la empresa no lleva inventario en Pedidly. Si no hay SAP u
  otro sistema conectado, que la empresa marque cada producto como
  disponible o agotado.
- **Hecho (rama `feat/control-existencias-manual`):**
  - Admin → Configuración → "Control de existencias": **Manual** (por
    defecto) o **Por cantidades**. Con ERP o Google Sheets conectado se usa
    siempre el stock del sistema.
  - Manual: en Admin → Productos un interruptor Disponible/Agotado por
    producto. Agotado se ve en el portal y en el pedido del vendedor pero no
    se puede pedir; despacho sí puede agregarlo. El servidor rechaza pedidos
    con agotados (portal y vendedor) y las sugerencias los omiten.
  - Dashboard: en manual la tarjeta pasa a "Agotados"; en ambos modos se
    muestran 10 con enlace a Productos.
  - Migración `20261215100001_control_existencias.sql` (`tenants.control_existencias`,
    `productos.disponible`). Sin la migración todo sigue como antes.
  - Tests: `tests/existencias.test.ts`.

### Integraciones: logos de los ERP + Google Sheets (catálogo e inventario)
- **Pedido:** logos de SAP Business One, Odoo y Business Central para que se
  vea mejor; conectar Google Sheets (catálogo + inventario) con un ejemplo de
  Apps Script listo en la app, sin que Pedidly modifique la hoja.
- **Hecho (rama `feat/integraciones-logos-y-sheets`):**
  - Logos SVG de Wikimedia Commons en `public/integraciones/` (créditos y
    licencias en `CREDITOS.md`; Odoo es CC BY 4.0). Fila "Funciona con",
    tarjetas con logo para elegir el ERP (radios nativos con ✓) y logo en la
    conexión guardada.
  - Google Sheets por "push": el Apps Script de la hoja manda
    `{encabezados, filas}` a `POST /api/integraciones/sheets` con un token
    por empresa (hash sha256 + copia cifrada). Mismas reglas que el ERP
    (`sincronizar_productos_erp`). Migración
    `20261214100001_integracion_sheets.sql`. Doc en `docs/integracion-sheets.md`.
  - Revisión de accesibilidad antes de la UI: confirmación en línea que
    devuelve el foco (también arregla el "Desconectar" del ERP), bloque de
    código desplazable con teclado, estado con ícono además del color.
  - 138/138 tests, typecheck y lint OK; script generado con sintaxis válida.
    Probado en local: logos, selector de ERP y aviso de migración pendiente.

### Portada: laptop con Despacho e iPhone con video real (claro/oscuro)
- **Pedido:** cambiar el dibujo genérico del inicio de la portada por una
  laptop con capturas de `/despacho` y un iPhone con los videos reales que
  pasó el usuario (`Video_en_web/`), uno claro y uno oscuro, que cambien con
  el tema. El resto de la portada, igual.
- **Hecho (rama `feat/portada-dispositivos`):**
  - `components/portada/dispositivos.tsx` reemplaza a `maqueta-panel.tsx`
    (borrado). Laptop dibujada con CSS + iPhone con isla dinámica y botón
    Pausar/Reproducir; se conserva la tarjeta flotante "Nuevo pedido".
  - Archivos en `public/portada/`: `despacho-claro.jpg` / `despacho-oscuro.jpg`
    (1440x900 a 2x) y `celular-claro.mp4` / `celular-oscuro.mp4` con sus
    pósters (las dos fotos del usuario).
  - Las capturas se tomaron de `/despacho` en local con el login de prueba
    (producción pide una cuenta real); es la misma pantalla con datos de prueba.
  - Revisión de accesibilidad antes de escribir: figure + figcaption sr-only,
    botón de pausa fuera de `aria-hidden`, sin `autoPlay` (arranca desde el
    efecto), respeta "reducir movimiento" (no reproduce ni descarga), pausa
    fuera de pantalla sin pisar la pausa del usuario, `motion-safe:animate-ping`.
  - Probado con Playwright: claro y oscuro cambian captura y video, el botón
    pausa con teclado, sin errores en consola. Typecheck, lint y 131/131 tests OK.
- **Cómo quedó:** mezclado por PR #42 y en producción (www.pedidly.app ya
  sirve las capturas y los videos nuevos).

### Cartera del vendedor al crearlo + Mi cuenta (contraseña y Google/Microsoft)
- **Pedido:** asignar clientes rápido al crear un vendedor; que cada
  vendedor cambie su contraseña y pueda entrar con Google o Microsoft.
- **Hecho (rama `feat/vendedor-clientes-y-cuenta`):**
  - Admin → Usuarios: con rol Vendedor el formulario muestra "Clientes de
    este vendedor" (buscador sin tildes, "Marcar los sin vendedor", "Quitar
    todos"). Al guardar, `guardarCartera` asigna los marcados y deja sin
    vendedor los desmarcados (lógica pura en `lib/domain/asignacion-clientes.ts`).
  - Página `/cuenta` (enlace "Mi cuenta" en la barra lateral, todos los
    roles): cambiar contraseña pidiendo la actual; conectar/desconectar
    Google o Microsoft con `linkIdentity` (`/auth/vincular`, vuelve por
    `/auth/callback` con la cookie `vinculo_oauth`). Con login de prueba
    muestra un aviso y no deja tocar nada.
  - Revisión de accesibilidad antes de escribir la UI y cambios aplicados:
    Enter en el buscador no envía, aria-disabled en botones en bloque,
    errores ligados a los campos (`campoA11y`), aviso del resultado con
    foco, Label del Select ligado al control.
  - 131/131 tests, typecheck y lint OK. Probado en local con el login de
    prueba (selector, buscador, cambio de rol, aviso). La contraseña y la
    conexión con Google no se pudieron probar de punta a punta (piden un
    usuario real).
- **Cómo quedó:** mezclado por PR #39 y en producción (deploy de Vercel OK,
  `/cuenta` y `/auth/vincular` responden). `main` ahora está protegida: todo
  cambio entra por PR con el check "Lint, tipos, tests y build".

### Entrega IS2: informe de cumplimiento y correcciones (rama `docs/entrega-is2`)
- **Pedido:** leer la "Guía completa de repaso" de IS2, hacer un PDF de qué
  cumple Pedidly y qué no, corregir lo posible y rehacer el diagnóstico.
- **Hecho:** README real, C4 nivel 1 y 2 al día (microservicio, Twilio, ERP,
  tareas programadas), `docs/evidencias.md`, borrador de
  `docs/reflexion-final.md`, autor en la presentación (CEUTEC) y regla en la
  bitácora de IA. Usuario demo `demo@pedidly.app` (admin) creado en producción
  en la empresa de prueba (tenant 8); login verificado. La contraseña no se
  guarda en el repo.
- **Cómo quedó:** informe v2 en `Claude outputs/Informe-cumplimiento-IS2-Pedidly-v2.pdf`:
  13 de 18 entregables cumplen y 5 en parte (86 %, antes 69 %). Después,
  con Chrome: `main` protegida (PR + check de CI, sin aprobaciones, sin
  bypass), Web Analytics activado en Vercel (plan incluido; Speed Insights ya
  estaba) y Monitor ejecutado a mano en verde. Falta: cliente real, reflexión
  propia y 2 correcciones a la IA que lo digan en el commit.

### Integración con ERP mezclada a main (PR #34)
- **Pedido:** traer la rama `feat/integracion-erp` al día con `main`,
  resolver conflictos y subirla a `main`.
- **Hecho:** merge de `main` en la rama; los únicos conflictos eran
  `contexto/bitacora.md` y `contexto/decisiones.md` (se conservaron las
  entradas de ambos lados). Typecheck OK, 125/125 tests, lint sin errores.
  Rama y `main` subidas.
- **Cómo quedó:** la integración ERP está en `main`, pero sigue sin probar
  contra un ERP real; ver la sección ERP en `pendientes.md` (migración,
  `ERP_CREDENCIALES_CLAVE`, pruebas con sandbox).

### Lema de IA: fuera de /home, sección propia en la portada
- **Pedido:** el aviso de IA no va dentro de /home sino en la página web
  informativa, y mejor diseñado.
- **Hecho (rama `feat/ia-en-portada`):** se quitó el aviso de /home. En la
  portada, sección `#ia` (tarjeta marino con el lema como título y tres
  puntos: pedido sugerido, catálogo con IA y recordatorios por SMS), enlace
  "Con IA" en el menú y la insignia del inicio ("IA · Pedidos sugeridos y
  catálogo automático") lleva a esa sección. Se corrigió el texto: el
  importador acepta Excel, PDF, Word y CSV, no fotos.

### Foto con cámara, entrada a /home, lema de IA y vista móvil
- **Pedido:** tomar foto del producto desde el celular para su SKU; mensaje
  "usa Inteligencia Artificial para impulsar tu negocio"; quitar "Pedidos
  B2B para distribuidoras" (en login y portada solo el logo); entrar siempre
  a /home; mejorar todo en el celular.
- **Hecho (misma rama `feat/precios-por-cliente`):**
  - Foto: en el formulario de producto, "Tomar foto" (abre la cámara
    trasera) y "Galería". En la lista de productos, tocar la miniatura
    abre la cámara y la guarda sola (`cambiarFotoProducto`). Las fotos se
    achican en el navegador (`lib/imagen/comprimir.ts`, WEBP/JPEG de 1280px)
    para no pasar el límite de 2 MB.
  - `PRODUCTO.lema` ahora es el mensaje de IA: insignia de la portada y
    banner en /home. Subtítulo por defecto de la marca vacío. Login y pie
    de la portada solo con el logo.
  - `inicioDeRol` devuelve siempre /home. Se mantienen suscripción,
    bienvenida e importar catálogo (admin sin productos).
  - Celular: barra de pestañas abajo (`NavInferior`), barra de arriba fija,
    márgenes más chicos, pestañas de Admin deslizables con la activa a la
    vista, tarjetas en vez de tabla en Productos, Clientes y Precios por
    cliente, columna de acciones fija en Usuarios/Zonas/Categorías
    (`.tabla-movil`), pedido del vendedor sin columnas cortadas y /home
    con filas compactas. Revisado a 390 px.

### Precios y productos por cliente + marco azul en el portal
- **Pedido:** que la empresa controle, cliente por cliente, qué productos
  tiene disponibles y precios preferenciales; y un marco azul de Pedidly
  arriba del portal `/cliente`, suave y moderno.
- **Hecho (rama `feat/precios-por-cliente`, worktree aparte):**
  - Migración `20261213100001_condiciones_por_cliente.sql`:
    `clientes.descuento_pct` (0–100) y tabla `cliente_productos`
    (`disponible`, `precio_especial`) con RLS por tenant. **Pendiente de
    aplicar en producción.** Sin aplicarla todo sigue a precio de lista.
  - Regla pura en `lib/domain/condiciones-cliente.ts`: precio especial >
    descuento general > lista; los no disponibles no aparecen.
  - Se aplica en el servidor en los tres lugares que cobran: portal
    (`supabase-repositorio.catalogo`), vendedor (`catalogoActivo(tenant,
    cliente)` y la página del pedido) y despacho al agregar productos a un
    pedido (lo que ya estaba conserva su precio).
  - Admin → Clientes → ícono de etiquetas: `/admin/clientes/[id]/condiciones`
    con descuento general, buscador, filtros (todos / con cambios /
    ocultos) y por producto: disponible, precio especial y "Paga".
  - Portal: encabezado dentro de `.marco-pedidly` (borde azul, degradé y
    franja arriba), mezcla en oklab para que no tire a rosado. Visto en
    claro y oscuro en el demo local.
  - 105/105 tests (5 nuevos).
- **Además:** #31 (SMS) se había mergeado contra `feat/cumplimiento-is2`, no
  contra main; se llevó a main con #36 (conflicto de `decisiones.md`
  resuelto conservando ambas entradas).

### Pedido sugerido: se ofrece, no se carga solo (cliente y vendedor)
- **Pedido:** el sugerido se autocreaba; que salga arriba como opción "ver
  pedido sugerido" según el histórico y que solo se añada si se elige, con
  una interfaz sencilla en el portal y en el pedido del vendedor.
- **Hecho (rama `feat/sugerido-opcional`, en worktree aparte porque otra
  sesión trabajaba en `feat/cumplimiento-is2`):** el borrador del portal
  arranca vacío (`BORRADOR_VACIO`). `components/pedido/oferta-sugerido.tsx`:
  franja "Pedido sugerido · N productos · L total" con "Ver" (despliega la
  lista) y "Agregar" (`sumarSugerencia`: suma lo que falta y respeta lo ya
  cargado); después se oculta. En el vendedor, la página calcula el
  sugerido de mañana (plantilla → historial → último) y la casilla de
  cantidad pasó a controlada para poder llenarla. Se borró
  `aviso-sugerencia.tsx`. 80/80 tests; portal probado en el demo local
  (vendedor sin probar: necesita sesión y base real).
### Integración con ERP: SAP Business One, Odoo y Business Central (solo lectura)
- **Pedido:** cada distribuidora conecta su ERP con sus credenciales y
  Pedidly trae catálogo y existencias. Solo lectura. Credenciales seguras y
  aisladas por tenant; no tocar nada ajeno a la integración; verificar las
  APIs en la documentación oficial.
- **Hecho (rama `feat/integracion-erp`):**
  - Migración `20261212100001_integracion_erp.sql`: tabla `erp_conexiones`
    (una por tenant, RLS forzado sin políticas, solo service_role) y función
    `sincronizar_productos_erp` (alta/actualización por SKU, stock por ajuste
    en `movimientos_inventario`, no toca costo/stock mínimo/foto).
  - Credenciales cifradas con AES-256-GCM (`lib/infra/cifrado.ts`), clave en
    `ERP_CREDENCIALES_CLAVE`, tenant como dato autenticado.
  - Dominio `lib/domain/erp.ts`, caso de uso `lib/aplicacion/sincronizar-erp.ts`,
    conectores `lib/infra/erp/{sap-b1,odoo,business-central}.ts`.
  - Admin → Integraciones (probar y guardar, sincronizar ahora, desconectar).
  - `/api/cron/erp` + `.github/workflows/erp.yml` (cada hora, min 35).
  - `docs/integracion-erp.md` (qué pedir a cada cliente, fuentes oficiales).
  - 20 tests nuevos (117/117), typecheck y build OK. Sin probar contra ERPs
    reales ni en navegador.

### Arreglos urgentes de la auditoría de UX (puntos 1–4)
- **Pedido:** arreglar lo más urgente que encontró la auditoría con agente
  y Chrome: "null" en pantalla, regenerar token sin confirmar, Enter que
  creaba el pedido del vendedor, y listas largas sin buscador.
- **Hecho (rama `fix/urgentes-auditoria`):**
  1. `esVacio` en `lib/importacion/tipos.ts`: "null", "N/A", "-", "none"…
     cuentan como vacío al importar. Migración
     `20261210100001_limpiar_textos_null.sql` limpia lo ya guardado
     (teléfonos, contactos, direcciones; borra zonas y categorías llamadas
     "null" soltándolas antes). **Pendiente de aplicar en producción.**
  2. Admin → Clientes: "Generar un link nuevo" separado de Copiar y con
     confirmación que nombra al cliente.
  3. Pedido del vendedor: Enter ya no envía; "Revisar pedido" abre un
     resumen (cantidades, subtotales, total) y desde ahí se crea. Buscador
     por nombre o código (filas ocultas, no se pierde lo cargado).
  4. Buscador `?q=` (`components/buscador-url.tsx` + `lib/filtro-texto.ts`)
     en Mis clientes, Admin → Clientes (negocio, contacto, teléfono, zona,
     vendedor) y Admin → Productos (nombre, código, categoría).
  - 77/77 tests; sin probar en navegador.

### Recordatorios por SMS ("hoy es tu día de pedido")
- **Pedido:** mandar un SMS al cliente cuando no hizo su pedido. Decidido con
  el usuario: canal **SMS** y regla **"hoy era su día"**.
- **Hecho (rama `feat/recordatorios-sms`, sale de `feat/cumplimiento-is2`):**
  migración `20261211100001_recordatorios_sms.sql` (config en `tenants`,
  `clientes.recibir_recordatorios`, tabla `recordatorios_sms` con único por
  cliente y día + RLS, índice de pedidos por cliente); dominio
  `lib/domain/recordatorio.ts`; caso de uso `enviar-recordatorios.ts`;
  adaptadores Supabase y Twilio (fetch, sin SDK; simulado sin credenciales);
  `GET /api/cron/recordatorios` con `CRON_SECRET`; workflow horario
  `recordatorios.yml`; sección en Admin → Configuración (hora, texto con
  vista previa y conteo de SMS, últimos envíos) y switch por cliente.
  Detalle en `docs/recordatorios-sms.md`.
- **Cómo quedó:** 97 tests en verde, tipos y lint OK. Falta aplicar la
  migración, poner `CRON_SECRET` en Vercel y GitHub y, para SMS reales, las
  variables de Twilio.

### Cumplimiento IS2: SonarCloud, bitácora de IA, presentación y observabilidad
- **Pedido:** resolver los 4 faltantes de la auditoría (SonarCloud en ERROR,
  bitácora de IA, presentación + demo, observabilidad).
- **Hecho (rama `feat/cumplimiento-is2`):**
  - SonarCloud: `ci.yml` con `npm ci --ignore-scripts` y `npm run typecheck`
    (sin npx); `Dockerfile` sin glob, con lock y `--ignore-scripts`; SSRF en
    `main.ts` resuelto armando la URL solo con rutas conocidas; `Number.NaN`;
    `tabIndex={-1}` en el canvas de `zona-cursor`.
  - `docs/bitacora-ia.md` (4 casos con SHA y PR).
  - `public/presentacion.html` → `www.pedidly.app/presentacion.html`.
  - `public/arquitectura.html` → diagrama interactivo de servicios por
    recorrido (pedido, login, importar, despacho, vigilancia), enlazado desde
    la presentación. Sin Google Fonts: la CSP del sitio no los permite.
  - Observabilidad: logger JSON con datos sensibles ocultos, `medir()` en
    `pedido.crear` y `portal.enviar_carrito`, `console.error` del servidor
    pasados al logger, `@vercel/analytics` + `@vercel/speed-insights`,
    `version` en `/api/health`, `.github/workflows/monitor.yml` cada 15 min,
    `docs/observabilidad.md`.
- **Cómo quedó:** 81 tests app + 27 microservicio en verde, tipos y lint OK.
  Microservicio probado instalando con `--ignore-scripts` (sharp y canvas
  cargan). La rama sale de `fix/urgentes-auditoria` (PR #29).

### Auditoría contra la guía de Ingeniería de Software II
- **Pedido:** leer la guía de repaso del curso (29 págs.), ubicar en el código
  y la app lo que pide, ver qué se cumple y qué no, y hacer un PDF nuevo.
- **Hecho:** verificado contra repo, sitio en vivo, GitHub y SonarCloud. PDF
  `Pedidly — Cumplimiento Ingeniería de Software II.pdf` en la raíz (sin
  commitear). Resultado: 9 de 18 áreas cumplen, 5 parcial, 4 faltan.
- **Cumple:** SOLID/DIP (`crearPedido` + `PedidoRepository`), tests (74 + 29,
  cobertura 96 % en `lib/`), C4 + 2 ADRs, `db-export.json` (vale hasta
  17/01/2027), CI, sitio en vivo con health/SEO/404/PWA y 6 cabeceras.
- **No cumple / falta:** Quality Gate de SonarCloud en ERROR (8
  vulnerabilidades en `ci.yml`, `Dockerfile` y un SSRF en el microservicio),
  observabilidad, bitácora de IA con 2 SHAs, presentación HTML + demo.
  Parcial: README de plantilla, sin branch protection, código muerto,
  escalabilidad (índices, cola).

### Portal: total estimado en la tarjeta del pedido enviado
- **Pedido:** que la tarjeta de un pedido ya hecho muestre el total estimado.
- **Hecho (rama `feat/total-tarjeta-pedido`):** `LineaPedidoEnviado` trae
  `subtotal` (de `pedido_items.subtotal`, el precio guardado al pedir). La
  tarjeta muestra "Total estimado" debajo de los datos y, al abrirla, el
  subtotal de cada línea. 74/74 tests.

### Portal del cliente: carrito en tabla y menos texto
- **Pedido:** que al tocar el carrito de arriba salga el pedido en tabla,
  editable, y se envíe desde ahí; más sencillo y con menos texto de ayuda.
- **Hecho (rama `feat/carrito-tabla`):** el carrito (hoja inferior) muestra
  el pedido del día elegido en tabla: producto, cantidad (−/+), subtotal y
  ✕; nota corta, total y "Enviar pedido". Se quitó el paso "Añadir al
  carrito" y la sección "Tu pedido" de la pantalla: lo del catálogo va
  directo al pedido y la barra "Ver pedido" abre la tabla. Cada día sigue
  con su borrador en el navegador; el carrito viejo de varios días se migra
  solo a los borradores. Textos: "Entrega", ✓ en días enviados (sin
  leyenda), aviso de sugerido en una línea. 74/74 tests; no se pudo ver en
  local (el dev server viejo estaba trabado).

### Sin catálogo, la app lleva al admin a Importar con IA
- **Pedido:** que si la persona entra y todavía no cargó el catálogo, la app
  la dirija a importarlo con IA.
- **Hecho (rama `feat/redirigir-sin-catalogo`):** `EstadoCuenta` trae
  `tieneCatalogo` (algún producto en el tenant). `destinoDeSesion` manda al
  admin sin productos a `/admin/importar` al entrar (login, Google/Microsoft
  y `/home`, que es a donde va la portada con sesión). No bloquea el resto
  del panel: arriba aparece una franja ámbar "Subirlo con IA" y en Importar
  un aviso con la opción de cargarlos a mano. Vendedor y despacho no se ven
  afectados. La bienvenida sigue igual (va primero).

### Imagen genérica para productos sin foto
- **Pedido:** que todos los productos tengan imagen, aunque sea genérica,
  para que no haya huecos en blanco.
- **Hecho (rama `feat/foto-generica-productos`):** `FotoProducto` ya no
  muestra la cajita gris: si no hay foto, dibuja una ilustración con ícono y
  color según de qué es el producto (cemento, varilla, tubería, pintura,
  carne, arroz, bebidas… 35 tipos; si no reconoce nada, una llave inglesa
  azul). Lógica pura en `lib/producto/ilustracion.ts` (por nombre y, si no
  alcanza, por categoría; palabras cortas solo sueltas). Se pasa la
  categoría en el portal, Admin → Productos y la vista previa de
  importación. No se guarda nada en la base. Test nuevo; 74/74.

## 2026-12-09

### Resumen general en `contexto/resumen.md`
- **Pedido:** una lista en `contexto/` de todo lo hecho, subida al repo, para
  retomar en otra sesión con Claude.
- **Hecho (rama `docs/contexto-resumen-general`):** `contexto/resumen.md`
  con qué es, dónde vive (Vercel, www.pedidly.app, Supabase, Render), todo
  lo hecho por área, lo más importante que falta y cómo trabajar. Enlazado
  desde `contexto/README.md` y `CLAUDE.md` (leerlo al empezar). En
  `pendientes.md` se sacó lo ya hecho (commit de importación múltiple y
  portada, despliegue del microservicio) y se sumó lo del dominio.

### Búsqueda: abreviaturas dentro de una sola palabra
- **Pedido:** "arena" traía "COSTILLA BRISKET INDIANA"; ajustar la búsqueda.
- **Causa:** el respaldo de abreviatura aceptaba las letras repartidas entre
  varias palabras del nombre (costillA bRiskEt iNdiAna).
- **Hecho (rama `fix/busqueda-abreviaturas`):** la abreviatura tiene que estar
  dentro de una sola palabra del nombre o código que empiece con la misma
  letra ("cmto" → cemento, "arz" → arroz). Comparado contra los catálogos
  reales (152 productos, 18 búsquedas comunes): solo se fueron falsos
  positivos ("pala" → Pintura látex, "pan" → Carretilla, "res" → Cerámica).
  Test nuevo; 70/70.

### Pedido sugerido según el día (automático + manual)
- **Pedido:** que el pedido sugerido del portal dependa del día que se pide;
  automático desde el historial y también manual desde el admin.
- **Antes:** el portal leía `plantillas_pedido` por día, pero nada la llenaba
  (0 filas), así que siempre sugería el último pedido.
- **Hecho (rama `feat/pedido-sugerido-por-dia`):**
  - `lib/portal/sugerencias.ts` (puro): prioridad plantilla manual → habitual
    del día (últimos 4 pedidos con entrega ese día de la semana; productos en
    al menos la mitad; cantidad = mediana) → último pedido.
  - `lib/data/sugerencias.ts`: historial (60 pedidos), plantillas y guardar
    un día (reemplaza; si el insert falla restaura lo anterior).
  - Admin → Clientes → ícono de calendario → `/admin/clientes/[id]/sugerido`:
    pestañas Lun–Dom, muestra la sugerencia automática y permite
    "Personalizar este día", editar y "Volver a automático".
  - Tests `tests/sugerencias.test.ts` (69/69 en total).
- **Quedó:** sin migración nueva (la tabla ya existía).

### Fotos y catálogo: subido a main y probado en producción
- **Pedido:** subir a main y probar lo que está en producción.
- **Hecho:** PR #19 mergeado (checks en verde), redeploy manual del
  microservicio en Render y deploy automático de Vercel. En producción:
  portal `/cliente` con catálogo en tarjetas, fotos, chips y +/−; barra
  "Tu pedido". La búsqueda "cemnto" ponía primero Arena y Cal (por la
  categoría): PR #20 hace que coincidir solo por categoría valga la mitad
  (test nuevo, 62/62). Importación con IA de un PDF en producción: 6/6 fotos
  correctas en la vista previa (no se guardó, era otro negocio).
- **Quedó:** en producción. Pendientes en `pendientes.md`.

### Fotos de productos, importación con fotos y catálogo visible en el portal
- **Pedido:** campo de foto en productos; que al subir el catálogo con IA se
  cargue el inventario con sus fotos; que `/cliente` se vea igual pero con el
  catálogo a la vista en tarjetas que se adaptan, y búsqueda "fuzzy".
- **Hecho (rama `feat/imagenes-catalogo`, sin commit):**
  - Migración `20261209100001_imagenes_productos.sql`: columna
    `productos.imagen_url`, bucket público `productos` (2 MB, PNG/JPG/WEBP) y
    `importar_productos` guarda la foto (si la fila no trae, conserva la que
    había).
  - Admin → Productos: miniatura en la tabla y campo "Foto" (subir, cambiar,
    quitar) en el diálogo. Subida en `lib/infra/imagenes-productos.ts`.
  - Microservicio: la IA no devuelve fotos, las señala. Excel/Word: las fotos
    se sacan del archivo y quedan como marca `[IMG:n]` en su fila
    (`src/infra/fotos-excel.ts` lee el ZIP directo: exceljs se caía con los
    .xlsx de openpyxl). PDF: la IA da página + recuadro y se recorta
    (unpdf + @napi-rs/canvas + sharp, con 8 % de margen). Todo sale en WEBP
    de hasta 800 px; tope 300 fotos por archivo. Respuesta con `imagenes`.
  - App: `leerArchivoConIA` sube las fotos a Storage y cambia cada id por su
    URL (`lib/importacion/fotos.ts`); vista previa con columna Foto; la
    plantilla CSV acepta columna `imagen_url` (solo https).
  - Portal: `components/pedido/catalogo-productos.tsx` con tarjetas con
    foto (columnas según el ancho), chips de categoría, "Ver más" de 24 en
    24, +/− en cada tarjeta y barra "Tu pedido" fija. Búsqueda nueva en
    `lib/portal/busqueda.ts`: por palabras en cualquier orden, nombre, código
    o categoría, con errores de tipeo (Damerau-Levenshtein). Despacho sigue
    con el buscador, ahora con miniatura.
- **Probado:** con Gemini real y catálogos de prueba con 6 fotos (xlsx,
  docx, pdf): 18/18 fotos al producto correcto. Tests: app 61/61,
  microservicio 27/27; tsc y eslint limpios. **Sin probar en el navegador**
  (el servidor de desarrollo se cortó por memoria) **y sin aplicar la
  migración**.

### Portada informativa (`/`)
- **Pedido:** página antes del login que explique Pedidly, con rubros
  dinámicos y los colores de la marca.
- **Hecho (rama `feat/portada-informativa`, sin commit):** `app/page.tsx`
  rehecha: encabezado fijo con anclas, hero con flechas (`ZonaCursor`) y
  dibujo del panel, cómo funciona (3 pasos), rubros en pestañas que rotan
  solas cada 6 s (8 rubros; teclado y "reducir movimiento"), funciones,
  antes/después, planes desde `lib/planes.ts`, preguntas y llamado final.
  Textos en `components/portada/contenido.ts`. Tailwind + azul/morado de
  `.tema-entrada` (no Bootstrap: chocaría con Tailwind/shadcn). Se agregó
  `allowedDevOrigins: ["127.0.0.1"]` para probar sin la sesión de localhost.
- **Probado** en Chrome (claro/oscuro, pestañas y rotación). Falta vista
  móvil real. Cifras del dibujo del panel son ilustrativas.
- **Ajuste:** color de la portada pasado al azul marino de la marca
  (`#001c6b`, clase `.tema-portada` y `.fondo-marino`), sin morado ni
  celeste. Agregado marketing por público ("Para tu equipo": vendedores,
  clientes, bodega, dueños, con celular ilustrativo) y franja de datos
  clave (24/7, 0 apps, 1 enlace, 3 roles). Registro/login siguen con el
  azul/morado de `.tema-entrada`.

### Dominio propio: www.pedidly.app
- **Pedido:** usar el dominio comprado y que el link de cada cliente salga ahí.
- **Ojo:** el dominio comprado es `pedidly.app` (no `.com`, que no existe).
- **Hecho:** Vercel: `pedidly.app` → 308 → `www.pedidly.app` (producción),
  `proyecto-b2-bv2-is-2.vercel.app` → 307 → `www.pedidly.app`, variable
  `NEXT_PUBLIC_SITE_URL=https://www.pedidly.app` (Production). Supabase: Site
  URL `https://www.pedidly.app` (estaba en localhost:3000) y redirect URLs
  `https://www.pedidly.app/auth/callback` y `https://pedidly.app/auth/callback`.
  Código (`57edc06`): el link del portal del cliente usa
  `NEXT_PUBLIC_SITE_URL`.
- **Cómo quedó:** canonical, robots y sitemap en `www.pedidly.app`; la URL
  vieja redirige. Falta probar login con Google en el dominio nuevo.

### Importación: todos los archivos juntos y vista previa visual
- **Pedido:** que la persona suba todos sus Excel/PDF/Word a la vez, que el
  sistema y la IA decidan qué es cada cosa, ver cómo va a quedar la tabla en
  la app y menos texto.
- **Hecho (rama `feat/importacion-multiple`, worktree en
  `C:/Users/MarioSoler/pedidly-wt/importacion`, sin commit):**
  microservicio con `tipo=auto` (el modelo reparte el archivo entre equipo,
  catálogo y clientes; un Excel puede traer los tres). App: un solo
  importador (`components/importacion/importador-multiple.tsx` +
  `tabla-previa.tsx`, lógica pura en `lib/importacion/lote.ts`): soltar
  varios archivos, tarjeta por archivo con su estado, CSV conocidos al
  instante (`detectarTipoCsv`), lo demás a la IA de a 2; pestañas Equipo /
  Catálogo / Clientes con la tabla como en Admin, filas con problema en rojo
  con lo que traían, quitar filas, repetidos entre archivos se unen;
  "Guardar todo" en orden equipo → catálogo → clientes. Bienvenida queda en
  2 pasos (archivos → listo). Se borró `importador-csv.tsx`.
- **Probado:** 4 archivos juntos en la empresa de prueba (equipo.xlsx,
  lista-precios.pdf, clientes.pdf, plantilla.csv) → 5 / 29 / 6, guardado OK.
  Tests 52/52 app y 21/21 microservicio, tsc, eslint y build OK.
- **Ojo al desplegar:** primero el microservicio (Render) y después la app;
  el servicio viejo responde "Tipo de carga inválido" a `auto`.

### Diagnóstico de lentitud progresiva (enjambre de 4 agentes, solo lectura)
- **Pedido:** la app va bien al principio y luego se pone lenta; diagnóstico
  completo, código muerto y duplicado.
- **Hallado:** no hay fugas de memoria (cliente ni servidor; SW, listeners y
  localStorage limpios; `next start` estable en 30 peticiones). Lo que
  degrada es lo que crece con los datos: `/descargas` trae todo el histórico
  de pedidos con ítems y lo filtra en el navegador; despacho trae todos los
  pendientes históricos (tope 600 ascendente: los de hoy pueden quedar
  fuera) y revalida el tablero entero en cada clic; dashboard agrega en JS;
  faltan índices `pedido_items(pedido_id)`, `pedido_items(producto_id)`,
  `pedidos(tenant_id, fecha_entrega)`, `pedidos(tenant_id, cliente_id,
  created_at desc)`. Bundle: jsPDF estático en `descargas-client.tsx` y
  react-query montado sin uso. En local, `next dev` + repo en OneDrive
  también degrada con el tiempo.
- **Cómo quedó:** sin cambios de código; plan en `pendientes.md`.

### Microservicio de IA en Render y login con Google activado
- **Pedido:** confirmar el despliegue en Render y activar Google/Microsoft.
- **Render:** el servicio responde (en `/` da "Ruta no encontrada", es lo
  esperado; probar con `/salud`). En Vercel van `IMPORTACION_IA_URL` (solo
  la base) e `IMPORTACION_IA_TOKEN` + redeploy.
- **Google:** encendido en Supabase con el Client ID; `/auth/v1/settings`
  confirma `google: true` y el botón aparece en /login. Pero al tocarlo
  Supabase responde "missing OAuth secret": falta guardar el Client Secret.
  Redirect URLs de localhost y Vercel ya estaban.
- **Microsoft:** sigue apagado (`azure: false`).

### Merge del rendimiento y prueba completa con los catálogos de muestra
- **Pedido:** mergear a `main`, probar la app e integrar la carga con IA con
  los catálogos de muestra hasta que funcione todo; luego mergear.
- **Merge:** PR #17 tenía conflicto con `main` (entró el microservicio de IA
  y el login OAuth); solo en `contexto/`. Integrado, CI verde y mergeado
  (`a2b20bb`). Producción confirmada en `pdx1` (0,27-0,38 s por ruta).
- **IA:** el microservicio levantado en local (token nuevo, clave de
  `.env.local`). Los 16 archivos de `catalogos-prueba/` leídos bien
  (productos 6/6, clientes 5/5, equipo 5/5). En el navegador, empresa nueva
  "Ferretería Arcoíris (prueba)": registro → pago simulado (Profesional) →
  equipo (Word, 8) → catálogo (PDF, 29) → clientes (Excel, 10) → panel →
  pedido → despacho (stock 850 → 840). Reimportar Excel y PDF actualiza por
  SKU sin duplicar.
- **Bugs arreglados (rama `fix/importacion-ia-integracion`):** "4.500" se
  leía como 4,5 (ahora 4500); costo y stock mínimo vacíos se guardaban en 0
  y al reimportar un PDF sin costos se **borraban** los costos (ahora se
  conservan; verificado en la base); el pedido del vendedor tenía
  `max=stock` (no se podía pedir sin stock, contra la decisión del 01/12),
  sin total, sin etiqueta accesible en las cantidades y con doble envío
  posible (ahora barra fija con total, botón desactivado al enviar,
  "Bajo pedido"); correo largo rompía la barra lateral; "Continuar a el
  resumen".
- **Cómo quedó:** 46/46 tests app, 17/17 microservicio, lint, tipos y build
  OK. En producción la IA sigue sin servicio desplegado (ver pendientes).

### Carga lenta al abrir el dominio y debug de UX
- **Pedido:** al poner el dominio la app se queda cargando mucho; depurar
  código y experiencia de usuario probando en Chrome.
- **Causas medidas:** (1) cada página del panel hacía ~5-7 viajes a Supabase
  en fila: el proxy validaba el usuario con `getUser` (Supabase Auth),
  `getSession` lo volvía a validar, luego usuarios → tenants → suscripción →
  branding; (2) las funciones de Vercel corren en `iad1` (Washington) y la
  base está en us-west-2 (Oregón): cada viaje cruza el país; (3) el proxy
  llamaba a Supabase Auth hasta para visitantes anónimos y los prefetch de
  la portada; (4) el login redirigía a `/login` para que este redirigiera
  otra vez al panel (dos renders completos); (5) quien ya tenía sesión veía
  la portada y tenía que pasar por Entrar → login; (6) solo despacho tenía
  `loading.tsx`: al navegar la pantalla quedaba quieta o en negro, y no había
  `error.tsx`. Además, en el Dashboard las fechas del gráfico de 30/90 días
  se encimaban en una tira ilegible.
- **Hecho (rama `fix/rendimiento-y-ux`):** proxy sin Supabase si no hay
  cookie de sesión del proyecto, y `getClaims()` (verifica el JWT ES256 en
  local) en vez de `getUser`; `/` con sesión → `/home`; proxy fuera de
  sw.js/manifest/robots/sitemap/health. `getSession` con `getClaims`, una
  sola consulta usuarios+tenants (embed) y precarga en paralelo de cuenta y
  branding (`getEstadoCuenta` y `getTenant` con `cache`). Login de prueba en
  paralelo. `loginAction` redirige directo a `destinoDeSesion`.
  `app/(dashboard)/loading.tsx` y `error.tsx` (con Reintentar). Gráfico con
  ~8 fechas visibles. `vercel.json` con `regions: ["pdx1"]`.
- **Cómo quedó (medido en local contra la misma base):** /home 1,18 s →
  0,55 s; /mis-clientes 1,64 → 0,88 s; /despacho 1,60 → 0,82 s; login
  completo ≈4,5 s → 1,35 s. En producción además se ahorran 2 viajes a
  Supabase Auth por página y la distancia Vercel↔Supabase. tsc, eslint, 35/35
  tests y `next build` OK.

## 2026-12-08

### Botones de Google/Microsoft solo si están activados
- **Hecho:** `proveedoresActivos()` (`lib/auth/oauth.ts`) ahora consulta
  `/auth/v1/settings` de Supabase (caché 1 min) y solo muestra los botones de
  los proveedores activados; si no, Supabase devolvía un JSON de error.
- **Cómo quedó:** commit `9d56a90` empujado a `main`.

### Quitar el bloqueo del pago para poder entrar
- **Pedido:** al pagar salía "El pago en línea todavía no está disponible";
  Mario quiere entrar.
- **Hecho:** `lib/cuenta.ts`: `PAGO_SIMULADO_ENABLED` ahora está encendido por
  defecto también en producción; solo se apaga con
  `PAGO_SIMULADO_ENABLED=false`. Ya no hace falta la variable en Vercel.
- **Cómo quedó:** en local funciona ya; en producción entra al desplegar.

### Configuración de Google OAuth (con Chrome)
- **Pedido:** configurar Google y Microsoft en Supabase con la extensión de Chrome.
- **Hecho:** Supabase (proyecto `kgnhbsojlszuwmgxpwmd`, el que usa la app;
  el ref del comentario de `.env.local` era de un proyecto viejo): Redirect
  URLs `http://localhost:3000/auth/callback` y la de Vercel. Google Cloud:
  proyecto nuevo "Pedidly" (aparte de gastos-mdss), consentimiento externo en
  modo prueba, cliente web "Pedidly web" con orígenes localhost/Vercel y
  callback de Supabase, Mario como usuario de prueba. El secreto lo guardó
  Mario (no se escribió en ningún lado).
- **Cómo quedó:** falta activar Google en Supabase (la página de providers no
  cargaba en Chrome) y todo Microsoft (Entra pide iniciar sesión).

### Login con Google y Microsoft + rama lista para presentar
- **Pedido:** dejar el proyecto listo para presentar, con login real con
  Google o Microsoft (Supabase Auth); el pago puede seguir de mentira.
- **Hecho (rama `feat/login-google-microsoft`, desde `origin/main` + merge de
  `feat/clean-code-microservicio`):** botones "Continuar con Google /
  Microsoft" en /login y /registro (`components/auth/botones-oauth.tsx`),
  rutas `app/auth/oauth` (arranca OAuth con PKCE) y `app/auth/callback`
  (canjea el código y manda al panel, a pagar o a /registro). Quien entra
  nuevo completa solo el nombre de la empresa
  (`app/registro/completar-form.tsx`, acción `completarRegistro`). Guía en
  `docs/login-google-microsoft.md`; variables nuevas en `.env.example`.
  Revisión de accesibilidad aplicada.
- **Merge:** conflictos en package.json (scripts de ambos), ia.ts (queda la
  versión del microservicio; el arreglo de regex de SonarCloud se pasó a
  `servicios/importacion-ia/src/dominio/filas.ts`) y notas de contexto.
- **Cómo quedó:** tsc y eslint limpios, 44/44 tests. Migraciones ya aplicadas
  en Supabase. No se probó en el navegador (el servidor de desarrollo se
  cortó por falta de memoria). Mergeado a `main` por PR a pedido de Mario.

## 2026-12-03

### App y microservicio prendidos en local
- **Pedido:** prender el proyecto de forma local.
- **Hecho:** `npm run servicio:ia` (puerto 4010) y `npm run dev` (puerto 3000)
  en la rama `feat/clean-code-microservicio`.
- **Cómo quedó:** `/salud` 200 con `modeloConfigurado: true`; la app responde 200.

### Resumen en PDF de los cambios de main
- **Pedido:** jalar el repo y hacer un PDF rápido con los cambios del día,
  resaltando que la distribuidora pidió ver los productos en lista.
- **Hecho:** `main` actualizado (PRs #8 al #14: PWA/SEO, headers de seguridad,
  `/api/health`, export de la base, cobertura, SonarCloud). PDF generado en
  `Resumen-cambios-2026-12-03.pdf` (raíz, sin commitear). El pedido de la
  distribuidora quedó en `pendientes.md`.
- **Cómo quedó:** `feat/clean-code-microservicio` sigue sin traer lo nuevo de `main`.

### Export de la base, cobertura y SonarCloud (entregables IS2)
- **Hecho:** `docs/db-export.json` generado con `scripts/exportar-esquema.mjs`
  (PR #11; 17 tablas, 38 FK, 48 índices, 12 con datos, 16 con RLS).
  `npm run test:coverage` → `coverage/lcov.info` commiteado (96.7% líneas de
  los archivos cargados por los tests; PR #12). SonarCloud público
  `MarioSoler21_ProyectoB2Bv2IS2` con análisis automático
  (`.sonarcloud.properties`); PR #13 corrigió 1 bug y 6 smells.
- **Cómo quedó:** quality gate OK, 0 bugs, 0 vulnerabilidades, 2 smells
  (a11y aceptados), 0.4% duplicación, 12.705 líneas.

### Checks de producción del curso (PWA, SEO, seguridad, health)
- **Pedido:** auditar https://proyecto-b2-bv2-is-2.vercel.app contra los
  checks automáticos del curso y completar lo que falte.
- **Hecho:** PR #8 (`feat/pwa-seo`): `app/manifest.ts` con iconos 192/512/
  maskable en `public/icons/`, `public/sw.js` (solo cachea estáticos) +
  `components/registrar-service-worker.tsx`, `metadataBase`/canonical/OG/
  Twitter en `app/layout.tsx` (URL en `lib/sitio.ts`), `app/robots.ts`,
  `app/sitemap.ts`, `app/not-found.tsx`. PR #9 (`feat/seguridad-health`):
  headers de seguridad en `next.config.ts`, `app/api/health/route.ts`,
  código del curso en meta `learn-verification` y `/verificacion.txt`.
  Merges con `--subject "chore(merge): …"` para que también sean
  convencionales. Antes: PR #6 (tests del lector CSV) y PR #7 (docs C4 + ADRs).
- **Cómo quedó:** Vercel redespliega solo al mergear a `main`. Verificado
  con curl en producción: 6 headers, `/api/health` 200 JSON, 404 propia con
  status 404, robots/sitemap/manifest/sw 200, `/home` 307 → `/login`.

## 2026-12-02

### Refactor Clean Code: prepararImportacion (entregable IS2)
- **Pedido:** refactor real con Clean Code para el curso, con tests antes y
  después, commit aparte y push a `main`.
- **Hecho:** en `lib/importacion/tipos.ts` se extrajeron `mapearEncabezados` y
  `convertirFilasDeDatos` de `prepararImportacion` (Long Method) y el `2` de
  los números de fila pasó a `FILAS_ANTES_DE_LOS_DATOS` (también en
  `validarFilas`). Primeros tests del proyecto:
  `tests/preparar-importacion.test.ts` (15 characterization tests), script
  `npm test` = `node --import tsx --test`, `tsx` como devDependency.
- **Cómo quedó:** 15/15 antes y después, eslint y tsc limpios. Commit
  `1a8d20d` en `main`.

### Código de verificación de la plataforma del curso
- **Pedido:** la plataforma de evaluación pide el código `LEARN-CAP-8FCEDD08`
  en el README como prueba de que el repo es propio.
- **Hecho:** sección "Verificación" al final de `README.md`, rama
  `docs/codigo-verificacion`, PR #5.
- **Cómo quedó:** PR #5 mergeado (luego verificado en la plataforma). Antes faltaba que la plataforma lo viera en
  `main`. Sigue fallando "historia real" (13 commits en 4 días; pide ≥25 en
  ≥5 días): se resuelve con trabajo real en más días, no con commits vacíos.

## 2026-12-01

### Clave de Gemini configurada
- **Pedido:** dejar lista la API key de Gemini usando la extensión de Chrome.
- **Hecho:** se tomó la clave existente de Google AI Studio y se guardó en
  `servicios/importacion-ia/.env` (ignorado por git). Se reinició el servicio
  (había quedado un proceso viejo ocupando el puerto 4010).
- **Cómo quedó:** `/salud` dice `modeloConfigurado: true`. Prueba real con una
  lista de 3 productos en texto: devolvió el CSV con SKU generados y avisos.

### Microservicio prendido en local
- **Pedido:** levantar el microservicio de forma local.
- **Hecho:** se creó `servicios/importacion-ia/.env` con un token aleatorio y
  se agregó `IMPORTACION_IA_URL` + el mismo token al `.env.local` de la app
  (ambos ignorados por git). Se levantaron `npm run servicio:ia` (puerto 4010)
  y `npm run dev` (puerto 3000).
- **Cómo quedó:** `/salud` responde 200, sin token responde 401, la app 200.
  Falta la clave de Gemini: sin ella la lectura con IA responde 503.

### PDF único de documentación técnica
- **Pedido:** un solo PDF con toda la parte técnica (servicios, microservicio,
  base de datos, roles) con diagramas fáciles; no varios archivos.
- **Hecho:** `diagramas-presentacion/Pedidly-documentacion-tecnica.pdf`
  (19 págs., 15 diagramas). Reemplaza a los 4 PDFs viejos de septiembre
  (flujograma, entidad-relación, arquitectura, casos de uso), que estaban
  desactualizados y sin el microservicio: se redibujaron dentro del PDF único.
  Incluye mapa de los 4 servicios, por qué la app es monolito modular y la
  IA un microservicio, capas hexagonales, ER, roles, casos de uso y
  flujograma del pedido.
- **Corrección:** el diagrama de estados decía que se podía anular un pedido
  despachado; en el código solo se anula antes de despachar.
- **Cómo quedó:** revisado página por página en el navegador. Generado con
  reportlab desde un script local (no está en el repo).

### Clean code (capas) + microservicio de lectura con IA
- **Pedido:** la materia pide clean code y microservicios.
- **Hecho (rama `feat/clean-code-microservicio`):**
  - Se mezcló `feature/refactor-capas` (hexagonal + Repository) sobre `main`.
    El caso de uso `crearPedido` se amplió con lo que `main` ya hacía: zona,
    vendedor de la venta, tope `CANTIDAD_MAXIMA` (ahora vive en el dominio),
    historial y anulación si fallan las líneas. 9 tests en
    `tests/crear-pedido.test.ts` (script `npm test`, usa `tsx`).
  - Microservicio `servicios/importacion-ia`: dominio / aplicación (puertos
    `ModeloIA`, `ConversorArchivos`) / infra (Gemini, exceljs+mammoth) / HTTP
    (`GET /salud`, `POST /v1/lecturas` con Bearer). La app quedó con el puerto
    `LectorArchivosIA` y el adaptador HTTP; se sacaron `@google/genai`,
    `exceljs` y `mammoth` de la app. README del servicio explica la
    arquitectura.
- **Cómo quedó:** tsc y eslint limpios en app y servicio; 17 tests del
  servicio pasan; prueba de humo con el servicio levantado (salud 200, sin
  token 401, sin clave de Gemini 503). Sin probar: los tests de la app (falta
  instalar `tsx`) y una lectura real con Gemini (falta la clave).

### Portal: productos sin stock salían bloqueados
- **Pedido:** en el link personal de pedidos (empresa de prueba) no se podía
  agregar ningún producto.
- **Causa:** el catálogo se cargó sin existencias (stock 0) y el buscador
  (`components/pedido/buscador-productos.tsx`) desactivaba los productos con
  stock 0 ("Sin stock"). Despacho no valida stock (solo descuenta).
- **Decisión del usuario:** permitir pedir sin stock. Ahora se agregan con su
  precio y la etiqueta "Bajo pedido"; aplica al portal y al diálogo de
  despacho.
- **Cómo quedó:** tsc y eslint limpios; probado en el portal: se agrega el
  producto y se habilita "Añadir al carrito" (no se envió ningún pedido).

### Bienvenida: no se guardaba lo subido ni había cómo seguir
- **Pedido:** al subir el catálogo no aparecía un botón para continuar a
  clientes y "no guardaba el estado".
- **Causa (log del servidor):** la IA leía el archivo y mostraba la vista
  previa, pero nunca se tocaba "Importar N filas"; al cambiar de paso la vista
  previa (solo en memoria) se perdía. Además la barra quedaba al final de la
  tabla, fuera de la pantalla.
- **Hecho:** botón "Guardar N filas" en una barra fija abajo (sticky) con aviso
  "todavía no está guardado"; en la bienvenida, al guardar aparece
  "Continuar a …". Lo leído sin guardar se recuerda en `sessionStorage` por
  tipo y vuelve al regresar al paso o recargar (sin gastar IA); se borra al
  guardar o elegir otro archivo. `ZonaCursor` pasó de `overflow-hidden` a
  `overflow-clip` (el hidden rompía el sticky).
- **Cómo quedó:** probado en el navegador: subir plantilla → ir a Clientes →
  volver: la vista previa se recupera y la barra "Guardar 29 filas" se ve.
  No se guardó nada en la empresa de prueba (queda para el usuario).

### Ejemplos de equipo y clientes + ajustes de la IA de clientes
- **Pedido:** varios archivos de ejemplo para subir equipo y clientes.
- **Hecho:** `catalogos-prueba/equipo/` (plantilla CSV, memo Word, organigrama
  PDF, CSV de planilla de otro sistema) y `catalogos-prueba/clientes/`
  (plantilla CSV, Excel con una hoja por ruta, directorio Word, lista tipo
  WhatsApp en .txt), con `LEEME-equipo-y-clientes.txt`. Los clientes usan los
  correos de los vendedores del equipo (subir equipo primero).
- **Arreglos en `ia.ts` al probarlos:** ferretería/depósito → `reventa`
  (salían "otro"); zona normalizada en código ("Ruta Centro"/"zona centro" →
  "Centro", evita zonas duplicadas); si el modelo devuelve texto roto o JSON
  inválido se reintenta una vez (pasó una vez con el Excel).
- **Cómo quedó:** probado contra Gemini: equipo 8/8 en plantilla y memo (6/8
  en organigrama y planilla: no traen PIN, los 2 de bodega salen con error
  esperado); clientes 10/10 en plantilla, Excel y Word, 5/5 en WhatsApp.

### Logo nuevo de Pedidly sin fondo
- **Pedido:** cambiar el logo por el nuevo (imagen del usuario), sin fondo y
  en blanco para que contraste con el sitio.
- **Hecho:** fondo quitado por transparencia calculada (bordes suaves).
  `public/brand/pedidly.png` (azul marino, tema claro),
  `pedidly-oscuro.png` (blanco, tema oscuro), `pedidly-isotipo.png` y nuevo
  `pedidly-isotipo-oscuro.png` (la "P" sola). `IsotipoPedidly` y
  `ConTecnologiaPedidly` ahora también cambian a blanco en oscuro.
  `app/icon.png` (favicon): "P" blanca sobre cuadro azul marino sólido de la
  marca (el usuario no quiso el degradado azul→morado).
- **Cómo quedó:** tsc y eslint limpios; revisado en el navegador.

### Diseño azul/morado con efecto de cursor en la entrada
- **Pedido:** interfaz más sencilla y bonita, azul y morado, con efecto al
  mover el cursor. Alcance elegido: toda la entrada.
- **Hecho:** clases `.tema-entrada`, `.fondo-entrada`, `.foco-cursor`,
  `.brillo`, `.texto-degradado` en `globals.css` (solo dentro de la entrada,
  no tocan el tema de cada empresa) y `components/zona-cursor.tsx` (luz que
  sigue al cursor y borde que se enciende en las tarjetas; apagado en
  táctil y con "reducir movimiento"). Aplicado en `MarcoCuenta` (registro,
  suscripción, bienvenida) y `/admin/importar`. Botones con degradado, pasos
  de la bienvenida como barra de progreso, importador con zona grande de
  arrastrar y soltar y la tabla de columnas plegada.
- **Cómo quedó:** tsc y eslint limpios; revisado en el navegador en modo
  claro y oscuro (bienvenida y suscripción).
- **Cambio:** la luz de fondo se reemplazó por un campo de flechas azules
  (canvas en `ZonaCursor`) que giran hacia el cursor o el dedo (también
  mientras se hace scroll en el celular) y se ponen moradas cerca. Solo anima
  mientras giran; con "reducir movimiento" quedan quietas. Verificado en el
  navegador con el cursor en dos posiciones.

### IA también para equipo y clientes
- **Pedido:** que la lectura con IA esté en empleados, catálogo y clientes.
- **Hecho:** `ia.ts` ahora es `leerArchivoConIA(tipo, archivo)`, con
  instrucciones por tipo. Clientes: zona = ruta/sector, giro → tipo_cliente,
  vendedor solo si el correo aparece, teléfonos extra a notas. Equipo: puesto
  → rol, PIN solo si está marcado como PIN, **contraseñas del archivo siempre
  se ignoran** (se generan). El importador acepta PDF/Word/Excel/CSV en los
  tres tipos; un CSV con las columnas de la plantilla sigue sin IA.
  Archivos de prueba 7 (clientes PDF) y 8 (equipo Excel) en
  `catalogos-prueba/`.
- **Cómo quedó:** tsc y eslint limpios. Probado contra Gemini con el código
  real: 6/6 clientes con tipo y zona correctos; 5/5 personas con rol
  correcto, PIN del bodeguero y claves del archivo descartadas.

## 2026-11-30

### Catálogo con IA: PDF, Word, Excel o CSV
- **Pedido:** que al subir el catálogo en cualquier formato (PDF, Word, CSV,
  Excel) la IA lo procese y lo cargue al sistema.
- **Hecho:** `lib/importacion/ia.ts` (`leerCatalogoConIA`): PDF va directo a
  Claude (`claude-opus-5-5`, salida estructurada con zod, fallback del
  servidor activado); Word se pasa a HTML con `mammoth` (conserva tablas);
  Excel `.xlsx` a texto con `exceljs`; CSV/TXT como texto. La IA devuelve
  filas que se convierten al CSV de la plantilla y pasan por la misma vista
  previa y validación: nada se guarda sin que el admin revise y confirme.
  Un CSV con las columnas de la plantilla sigue entrando directo, sin IA.
  Productos sin código reciben un SKU estable sacado del nombre. Sin precio
  queda como error en la vista previa (la IA no inventa precios). Botón para
  descargar lo que leyó la IA y corregirlo en Excel. Límite de Server
  Actions subido a 12 MB (archivo hasta 10 MB). Rama
  `feat/alta-suscripcion-carga-csv`, sin commit.
- **Cómo quedó:** tsc y eslint limpios; probado Excel → texto y respuesta
  simulada → vista previa.
- **Cambio de proveedor (2026-12-01):** el usuario eligió el plan gratis de
  Google Gemini. `ia.ts` usa `@google/genai` (modelo `gemini-flash-latest`,
  se cambia con `GEMINI_MODEL`; JSON con esquema). Se quitó
  `@anthropic-ai/sdk`. **No probado contra la API**: falta pegar la clave
  en `GEMINI_API_KEY` de `.env.local` (línea vacía lista).
- **Debug (2026-12-01):** "No pudimos leer el catálogo" era un 404:
  `gemini-flash-latest` no existe para esa clave. Además el SDK usa `v1` y el
  JSON con esquema solo va en `v1beta`, y el plan gratis da 503 ("high
  demand") seguido. Arreglo: `apiVersion: "v1beta"` y cadena de modelos con
  reintento (`gemini-2.5-flash` → `gemini-3.5-flash` →
  `gemini-3.1-flash-lite`). Probado contra la API: PDF 1 → 29 productos con
  código, precio contratista y stock; PDF 2 → 12 productos, 2 sin precio.

### Entrada a la app: registro, mensualidad y carga inicial por CSV
- **Pedido:** que una empresa nueva se registre, pague la mensualidad y
  recién ahí cargue sus datos (catálogo y cartera de clientes) por CSV.
  Decidido con el usuario: pago simulado por ahora, registro público, y por
  CSV también el equipo y el stock inicial.
- **Hecho:**
  - `/registro`: crea la cuenta de acceso, la empresa, su admin y una
    suscripción pendiente; entra directo.
  - `/suscripcion`: tres planes (Básico 60, Profesional 120, Empresa 200
    USD/mes), pago simulado que activa un mes (o suma un mes al
    vencimiento). Solo el admin paga.
  - `/bienvenida`: equipo → catálogo → clientes → resumen; cada paso se
    puede omitir; "Hacerlo después" cierra la bienvenida.
  - `/admin/importar`: la misma carga para después (pestaña "Importar").
  - Guardas: sin mensualidad al día todos van a /suscripcion; el admin de
    una empresa nueva va a /bienvenida. Las acciones exigen mensualidad.
  - CSV: separador `,` `;` o tab, tildes de Excel (Windows-1252), números con
    coma decimal, encabezados en español con alias, plantilla descargable,
    vista previa con errores por fila. Productos: alta o actualización por
    SKU, categorías y stock inicial (como ajuste). Clientes: por nombre,
    zonas nuevas, vendedor por correo. Equipo: contraseña temporal generada
    y mostrada una vez.
- **Migración:** `20261130100001_alta_suscripcion_importacion.sql` (falta
  aplicarla). Las empresas existentes quedan activas y sin bienvenida.
- **Verificado:** `tsc` y `eslint` limpios; pruebas del lector y la
  validación del CSV (Excel en español, comillas, repetidos, roles); en el
  navegador: login demo sin cambios, vista previa de importación, error
  claro si falta la migración, pantalla de suscripción. El registro, el
  pago y la importación real quedan por probar al aplicar la migración. El
  SQL se revisó a mano (no se pudo correr el parser).
- **Entorno:** Node no confiaba en el certificado de la red corporativa
  (`fetch failed` hacia Supabase, el login demo volvía al login). Se
  arregla arrancando con `NODE_USE_SYSTEM_CA=1 npm run dev`.
- **Rama:** `feat/alta-suscripcion-carga-csv` (sin commit todavía).

## 2026-11-27

### Los 8 arreglos de la evaluación
- **Pedido:** "haz todos estos cambios" (los 8 hallazgos sin sentido de
  `evaluacion-2026-11-27.md`).
- **Hecho:**
  1. **Permisos por rol:** matriz única en `lib/auth/permisos.ts`;
     `exigirPermiso` (páginas) y `sesionConPermiso` (acciones) en
     `lib/auth/acceso.ts`. Admin todo; vendedor Mis clientes; despacho
     Despacho y Descargas. El menú muestra solo lo permitido. Plan e
     identificador de la empresa quedan de solo lectura.
  2. **Dashboard:** separa ingresado / despachado+entregado / por despachar,
     periodo 7/30/90 días, días en hora de Honduras, "clientes que pidieron X
     de Y activos", lee más de 1000 pedidos (paginado).
  3. **Editar en despacho:** las líneas conservan el precio pactado; solo los
     productos nuevos toman precio de catálogo; cada edición queda en
     `pedido_historial` con el detalle.
  4. **Cartera por vendedor:** `clientes.vendedor_id`, el vendedor ve solo lo
     suyo, el pedido guarda vendedor, zona y origen; Admin → Clientes asigna
     vendedor y avisa cuántos quedan sin asignar.
  5. **Stock:** despachar descuenta (salida), deshacer devuelve (entrada);
     Admin → Productos registra entradas y ajustes por conteo.
  6. **Usuarios:** el admin crea el acceso (correo + contraseña inicial) en
     Supabase Auth; PIN con bcrypt, nunca viaja al navegador; no se puede
     dejar la empresa sin admin activo.
  7. **Deshacer:** el servidor lee el estado anterior de `pedido_historial`,
     solo dentro de 15 minutos.
  8. **Ciclo completo:** confirmado → en preparación → despachado →
     entregado, con botón del paso siguiente y acciones en lote. Todo pasa
     por funciones Postgres atómicas (`cambiar_estado_pedidos`,
     `deshacer_estado_pedidos`, `registrar_movimiento_stock`).
  - Login de prueba con una cuenta demo por rol (`lib/auth/fake-login.ts`).
- **Migraciones:** `20261127100001_cliente_vendedor.sql` (aplicada en dev),
  `20261127100002_usuarios_acceso.sql` y
  `20261127100003_ciclo_pedido_inventario.sql` (falta aplicarlas).
- **Verificado:** `tsc` y `eslint` limpios; el SQL parsea con el parser de
  Postgres. En el navegador se probó permisos por rol y la cartera del
  vendedor. El ciclo de despacho, stock y usuarios queda por probar después
  de aplicar las migraciones.
- **Rama:** `feat/evaluacion-correcciones` (reemplaza a
  `feat/vendedor-en-pedido`, que se puede descartar).

### Evaluación comercial con 10 roles
- **Pedido:** 10 agentes que evalúen la app en local con lógica comercial: cosas
  sin sentido, cosas lógicas de añadir, sugerencias.
- **Hecho:** 10 roles (gerente, vendedor, despacho, bodega, cliente del portal,
  cobranza, admin, comprador SaaS, auditor de lógica, analista) recorrieron la
  app en localhost y el código, solo lectura. Un sintetizador verificó en el
  código los 8 hallazgos "sin sentido" de mayor impacto (los 8 se sostienen).
- **Resultado:** `evaluacion-2026-11-27.md`. Ninguno pagaría hoy; con arreglos,
  9/10 pagarían USD 60-200/mes. Lo más grave y nuevo: no hay permisos por rol,
  el dashboard llama "ventas" a pedidos no despachados, editar un pedido en
  despacho le cambia el precio, y la cartera por vendedor no está en el código.
- **Queda:** decidir el orden; el top 10 está al final del informe.

## 2026-11-26

### Carpeta de contexto
- **Pedido:** una carpeta con el contexto de las conversaciones (lo que se pide
  y lo que se hace), que se vaya actualizando, y subirla a git.
- **Hecho:** se creó `contexto/` (este archivo, `decisiones.md`,
  `pendientes.md`, `revision-comercial.md`, `README.md`) y una regla en
  `CLAUDE.md` para que Claude la lea al empezar y la actualice al terminar cada
  tarea.
- **Rama:** `docs/contexto`.

### Cartera por vendedor y vendedor en el pedido
- **Pedido:** empezar por el punto 1 del roadmap de la revisión comercial.
- **Problema encontrado:** el pedido que crea el vendedor no guardaba
  `vendedor_id` ni `zona_id`, y "Mis clientes" mostraba todos los clientes de
  la empresa. Sin eso no hay ventas por vendedor ni comisiones. Además se podía
  crear un pedido para cualquier cliente cambiando el id en la URL.
- **Hecho:**
  - Migración `supabase/migrations/20260902100014_cliente_vendedor.sql`:
    columna `clientes.vendedor_id` + índices.
  - `lib/data/catalogo.ts`: `getClientes(tenantId, vendedorId?)`,
    `getCartera(session)`, `vendedorDeCartera(session)`.
  - `/mis-clientes` y `/mis-clientes/[id]/pedido`: el rol `vendedor` ve solo su
    cartera; admin ve todo.
  - `app/(dashboard)/mis-clientes/actions.ts`: valida que el cliente sea del
    tenant, esté activo y (si es vendedor) sea suyo; guarda `vendedor_id`,
    `zona_id` y `origen` correcto.
  - Admin → Clientes: campo y columna "Vendedor"; la acción valida que sea un
    vendedor activo del mismo tenant.
  - Accesibilidad (revisión del agente de accesibilidad): `SelectField` ahora
    asocia la etiqueta con el combobox y el error con el campo; botón "Editar
    <negocio>"; celda vacía se lee "Sin asignar".
- **Verificado:** `tsc`, `eslint` y `next build` pasan. No hay tests en el
  proyecto. No se probó con datos reales.
- **Rama:** `feat/vendedor-en-pedido` (sin commit todavía).
- **Queda:** aplicar la migración en Supabase (sin ella las pantallas de
  clientes fallan) y asignar vendedores. Ver `pendientes.md`.

### Revisión comercial con 10 distribuidores
- **Pedido:** 10 agentes actuando como distribuidores que revisen qué falta o
  qué se podría agregar, sobre todo en la parte comercial.
- **Hecho:** 10 perfiles (bebidas, abarrotes a crédito, ferretería, lácteos,
  farmacéutica, snacks en ruta, licores, limpieza institucional, agroinsumos,
  distribuidora multi-bodega). Cada uno leyó el código y dio veredicto, precio
  dispuesto a pagar, faltantes y su "dealbreaker".
- **Resultado:** ninguno pagaría hoy; el faltante n.º 1 (10/10) es crédito y
  cuentas por cobrar. Todo en `revision-comercial.md`.

### Subir cambios pendientes de Pedidly
- **Pedido:** "subilo al repo todo" → se aclaró que eran los cambios de Pedidly.
- **Hecho:** commit `4ffe95f` en la rama `chore/fake-login-branding-y-docs`
  (no en `main`): `lib/data/admin.ts` (marca por defecto si Supabase falla con
  login de prueba), `PROYECTO.md` y `Claude outputs/`. Se revisó antes que no
  hubiera claves. Push hecho.
- **Queda:** abrir el PR a `main`.

### MiroFish (fuera de este repo)
- **Pedido:** descargar, instalar y explicar https://github.com/666ghj/MiroFish.
- **Hecho:** clonado e instalado en `C:\Users\mario\MiroFish` (fuera del repo y
  de OneDrive). `.env` creado desde la plantilla, sin claves.
- **Qué es:** motor de predicción con miles de agentes de IA que simulan una
  red social a partir de documentos "semilla" (basado en OASIS de CAMEL-AI).
  Licencia AGPL-3.0, consume muchos tokens.
- **Queda:** poner `LLM_API_KEY` y `ZEP_API_KEY` en su `.env` y correr
  `npm run dev`.
