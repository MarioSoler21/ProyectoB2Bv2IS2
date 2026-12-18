# Decisiones

Cada decisión: qué se decidió, por qué, y fecha. Si una decisión cambia, no se
borra: se marca como reemplazada y se agrega la nueva.

---

### Factura con CAI ahora, preparada para la electrónica — 2026-12-16
- Se emite factura con CAI (rango autorizado por el SAR). El cálculo y el
  caso de uso no dependen del CAI: el emisor es un puerto (`EmisorFiscal`)
  que se cambia por uno electrónico cuando el SAR publique formatos.
- Se factura solo un pedido despachado o entregado (antes se puede editar).
  Una factura no se edita: se anula con motivo y se emite otra.
- Solo el admin factura.
- **Por qué:** la factura electrónica empieza en 2027 por etapas y sin fecha
  para pymes; mientras tanto el CAI es lo válido. Elegido por el usuario.

### Sin control de existencias en la app — 2026-12-11
- Un producto se puede pedir si está activo; no se muestran stock, mínimos,
  «disponible» ni «agotado». Reemplaza el control manual/por cantidades del
  2026-12-01. Las columnas siguen en la base por si se vuelve atrás.
- **Por qué:** pedido del dueño del producto: confundía y no lo usan.

### Precios y visibilidad por producto, también para vendedores — 2026-12-11
- Además de Admin → Clientes → Condiciones, cada producto tiene «Clientes y
  precios». Admin ve todos los clientes; el vendedor solo su cartera (se
  valida en el servidor). Usa la misma tabla `cliente_productos`.

### Claves nuevas de Supabase (publishable / secret) — 2026-12-11
- Se usan las claves de formato nuevo en lugar de las JWT anon/service_role.
  Los nombres de las variables no cambian: `SUPABASE_SERVICE_ROLE_KEY` guarda
  la clave secreta y las `NEXT_PUBLIC_*_KEY` la publishable.
- **Por qué:** Supabase las recomienda (se pueden rotar sin cortar las demás)
  y el SDK actual las acepta tal cual.

### Existencias: manual por defecto, cantidades con ERP/Sheets — 2026-12-10
- Las distribuidoras que no llevan inventario en Pedidly veían todo "sin
  existencias". Por defecto el admin marca disponible/agotado.
- Agotado: visible pero no se puede pedir (cliente y vendedor); despacho sí
  lo puede agregar. Se valida en el servidor, no solo en la pantalla.
- Por cantidades sigue igual: en 0 se pide "bajo pedido" (decisión
  2026-12-01). Con ERP o Sheets conectado se fuerza este modo.

### Google Sheets: la hoja empuja, Pedidly solo recibe — 2026-12-10
- Apps Script dentro de la hoja en vez de leer un enlace público: la hoja
  puede seguir privada, no hace falta OAuth de Google y Pedidly nunca puede
  modificarla. Envía cada 5 min si hubo cambios y cada hora igual.
- Token por empresa: hash para validar y copia cifrada para volver a
  mostrar el script completo. "Token nuevo" invalida el anterior.
- Logos de marcas solo para indicar compatibilidad, sobre fondo blanco para
  que se vean en modo oscuro.

### Hero de la portada con capturas y video reales — 2026-12-10
- Las capturas de la laptop se alternan solo con CSS (`dark:hidden`) para
  que no parpadeen al cargar; el video se elige con el tema resuelto
  después de montar, así se descarga uno solo (5 MB oscuro, 8 MB claro).
- Los videos van tal cual llegaron (384x848, H.264): no se recomprimieron.

### Cartera desde el formulario del vendedor y Mi cuenta — 2026-12-10
- Marcar un cliente que era de otro vendedor lo pasa a este (se avisa en
  la fila "Hoy lo atiende …"). La lista solo se guarda si se mostró
  (`cartera_enviada`), así editar otro rol no toca clientes.
- Cambiar contraseña pide la actual (una sesión abierta en compu ajena no
  alcanza). Se hace con la sesión del propio usuario, nunca con service_role.
- Conectar Google/Microsoft usa vinculación manual de Supabase, así sirve
  aunque el correo sea distinto al de Pedidly. Con el mismo correo ya
  funcionaba solo (vinculación automática). No se deja desconectar la única
  forma de entrar.

### Todos entran a /home; en el celular, pestañas abajo — 2026-12-10
- Al entrar se va siempre a /home (antes, a la primera sección del rol).
  Siguen antes los pasos obligatorios: suscripción, bienvenida e importar
  catálogo si es admin sin productos.
- En pantallas chicas las listas largas del panel son tarjetas y la
  navegación principal es una barra fija abajo; el menú de arriba queda
  para cuenta y cerrar sesión.
- **Por qué:** la app se usa sobre todo desde el celular (vendedores en
  ruta, bodega).

### Precio por cliente: especial > descuento general > lista — 2026-12-10
- Cada cliente puede tener un descuento general y, por producto, un precio
  especial o el producto oculto. Se guardan solo las excepciones.
- El precio se resuelve en el servidor con la misma regla en portal,
  vendedor y despacho; un pedido ya hecho conserva el precio pactado.
- **Por qué:** en distribución B2B cada cliente negocia distinto; con
  excepciones sobre el catálogo único no hay que mantener listas de precios
  enteras, y sin la migración todo sigue funcionando a precio de lista.
### 2026-12-10 — Integración con ERP de solo lectura
- El ERP manda: el stock queda igual al del ERP con un "ajuste" en el
  historial (no se edita `stock_actual` directo). Productos que ya no vienen
  no se borran (pueden tener pedidos); costo, stock mínimo y foto siguen
  siendo de Pedidly.
- Credenciales cifradas en la app (AES-256-GCM, clave fuera de la base,
  tenant como AAD) en una tabla sin acceso para anon/authenticated. Se prueba
  la conexión antes de guardar.
- Odoo: JSON-2 para 19+ y JSON-RPC para 17/18 (se retira en Odoo 22).
  Business Central: client credentials (API.ReadWrite.All es el único
  permiso de API; Pedidly solo hace GET). SAP: Service Layer v2.
- Sincronización cada hora por GitHub Actions (como los recordatorios) y
  botón manual; URLs solo https públicas (sin IP privadas ni redirecciones).

### Recordatorios por WhatsApp en vez de SMS — 2026-12-18
- Mismo adaptador de Twilio con `whatsapp:` en los números; el canal se elige
  con `RECORDATORIOS_CANAL` (whatsapp por defecto, sms opcional).
- **Por qué:** los clientes ya usan WhatsApp y el SMS cuesta por segmento; la
  API de Twilio es la misma, así que no hizo falta otro proveedor.
- **Ojo:** fuera de la ventana de 24 h WhatsApp solo admite plantillas
  aprobadas; con clientes reales hay que registrar el recordatorio como
  plantilla.

### Recordatorios por SMS: Twilio por REST y cron en GitHub Actions — 2026-12-10
- El SMS sale por la API REST de Twilio con `fetch` (sin SDK) y lo dispara un
  workflow de GitHub Actions cada hora; sin credenciales el envío es simulado.
- Reglas: "le toca hoy" = plantilla para hoy o 2+ pedidos ese día de la
  semana en 8 semanas; uno por cliente y día (único en la base); se quitan
  á í ó ú para que cueste 1 SMS.
- **Por qué:** el plan Hobby de Vercel solo permite cron diario y cada empresa
  elige su hora; el puerto `EnviadorSms` deja cambiar de proveedor (o sumar
  WhatsApp) sin tocar el caso de uso.

### El pedido sugerido se ofrece, no se precarga — 2026-12-10
- Portal y vendedor arrancan con el pedido vacío; el sugerido aparece arriba
  del catálogo con "Ver" y "Agregar". Reemplaza el precargado automático.
- **Por qué:** el cliente sentía que el pedido "se creaba solo"; elegirlo a
  propósito es más claro y evita mandar cosas que no quería.

### Portal: un pedido por día, sin carrito multi-día — 2026-12-10
- El carrito es la tabla del pedido del día elegido; se envía ese día. Ya no
  se juntan varios días para enviarlos de una vez.
- **Por qué:** el cliente pidió un flujo más simple (ver, editar y mandar);
  los borradores por día siguen guardados, así que no se pierde nada.

### Admin sin catálogo: redirigir al entrar, no bloquear el panel — 2026-12-10
- Al entrar (login o Inicio) el admin de una empresa sin productos va a
  Importar con IA; en el resto del panel solo ve una franja de aviso.
- **Por qué:** sin productos los clientes no pueden pedir, así que es lo
  primero que hay que hacer; pero bloquear todo impediría cargar productos a
  mano o configurar el equipo mientras tanto.

### Productos sin foto: ilustración en pantalla, no imagen guardada — 2026-12-10
- Si un producto no tiene foto se dibuja un ícono con color según su tipo
  (nombre/categoría); no se generan ni suben imágenes a Storage.
- **Por qué:** cubre a todos los productos, también los que se carguen
  mañana, sin tocar datos de los clientes ni gastar almacenamiento; cuando
  suban una foto real, esa gana sola.

### Pedido sugerido: manual gana, si no el habitual del día, si no el último — 2026-12-09
Para cada día de entrega el portal sugiere: la plantilla que el admin armó
para ese día de la semana; si no hay, los productos que el cliente pidió en
al menos la mitad de sus últimos 4 pedidos de ese mismo día (cantidad =
mediana, redondeando hacia arriba con cantidad par); si no hay, su último
pedido. Se calcula al abrir el portal, no se guarda.
**Por qué:** los clientes repiten por día (el lunes reponen fuerte, el viernes
poco); la mediana evita que un pedido grande aislado infle la sugerencia y la
plantilla manual cubre los acuerdos fijos que el historial no ve.

### Fotos de productos: la IA las señala, no las inventa — 2026-12-09
Al importar, la IA solo dice cuál foto del archivo es de cada producto (marca
`[IMG:n]` en Excel/Word, página + recuadro en PDF); el servicio la recorta y
la achica a WEBP, y la app la sube al bucket público `productos`. No se
generan fotos con IA.
**Por qué:** el cliente tiene que ver el producto real que va a recibir; una
foto inventada genera reclamos. Pedir solo la ubicación es más barato y más
fiel que pedirle la imagen al modelo.

### Catálogo a la vista en el portal, búsqueda tolerante a errores — 2026-12-09
El portal del cliente muestra todo el catálogo en tarjetas con foto (por
categoría, de 24 en 24) y el buscador filtra por palabras en cualquier orden,
perdonando 1 error de tipeo (palabras de 4 a 6 letras) o 2 (7 o más).
**Por qué:** lo pidió la distribuidora: sus clientes no saben el nombre exacto
ni el código, y escriben desde el celular.

### Nunca commitear directo a `main` — 2026-11-26
Todo cambio va en una rama (`feat/…`, `fix/…`, `chore/…`, `docs/…`) y entra a
`main` por pull request. Así cada cambio se puede revisar y deshacer.

### Venta atribuida al vendedor del cliente cuando la carga el admin — 2026-11-26
Si un admin crea el pedido desde "Mis clientes", `pedidos.vendedor_id` toma el
vendedor asignado al cliente y `origen` queda en `admin`. Si lo crea un
vendedor, `vendedor_id` es él mismo y `origen` es `vendedor`.
**Por qué:** para comisiones y metas, la venta a un cliente de la cartera
cuenta para su vendedor aunque la cargue otra persona.

### El vendedor ve solo su cartera; el resto de roles ve todo — 2026-11-26
`getCartera(session)` filtra por `clientes.vendedor_id` solo si el rol es
`vendedor`. Un cliente sin vendedor asignado no lo ve ningún vendedor.
**Por qué:** es lo que pidieron las distribuidoras (control de cartera y
comisiones). Asignar clientes es responsabilidad del admin.

### Validar el vendedor en la app, no solo con la FK — 2026-11-26
La FK `clientes.vendedor_id → usuarios.id` no impide asignar un usuario de otra
empresa ni un usuario que no es vendedor. La acción del admin lo valida
(`validarVendedor` en `app/(dashboard)/admin/clientes/actions.ts`).
**Por qué:** las tablas son multiempresa y el admin usa el cliente
`service_role`, que se salta RLS.

### Cambios de UI pasan por revisión de accesibilidad — 2026-11-26
Un hook del proyecto exige que el agente de accesibilidad revise antes de
editar archivos de interfaz. Se respeta siempre.

### Proyectos externos fuera del repo y fuera de OneDrive — 2026-11-26
MiroFish se instaló en `C:\Users\mario\MiroFish`, no dentro de Pedidly.
**Por qué:** es otro proyecto, con licencia AGPL, y sus dependencias (~1 GB)
no deben sincronizarse con OneDrive ni mezclarse con este repo.

### Roadmap guiado por la revisión comercial — 2026-11-26
El orden de trabajo sale de `revision-comercial.md`: primero lo que piden más
distribuidoras y lo que tiene base en la BD.

### Matriz de permisos única, chequeada en el servidor — 2026-11-27
`lib/auth/permisos.ts` define qué puede cada rol; el menú y los guardas del
servidor leen la misma matriz. Cada página llama `exigirPermiso` y cada
acción `sesionConPermiso`, no basta con esconder el botón.
**Por qué:** el admin usa `service_role` (se salta RLS); sin chequeo en el
servidor un vendedor podía cambiar precios o hacerse admin.
(Reemplaza en parte "el resto de roles ve todo": ahora despacho no entra a
Mis clientes.)

### Cambios de estado y stock solo por funciones Postgres — 2026-11-27
`cambiar_estado_pedidos`, `deshacer_estado_pedidos` y
`registrar_movimiento_stock` hacen estado + historial + stock en una
transacción. Solo `service_role` puede llamarlas.
**Por qué:** que no quede un pedido despachado sin su salida de stock, ni un
deshacer elegido por el navegador.

### Deshacer lee el historial y vence a los 15 minutos — 2026-11-27
El estado al que vuelve un pedido sale de `pedido_historial`, nunca del
cliente. Pasados 15 minutos ya no se deshace (hay que anular o editar).

### Editar un pedido no cambia el precio pactado — 2026-11-27
Las líneas existentes conservan su precio; solo los productos agregados
toman el precio vigente del catálogo. Cada edición queda en el historial.

### Plan e identificador de empresa no los cambia el cliente — 2026-11-27
Se muestran de solo lectura en Configuración; los cambia el equipo de
Pedidly.

### PIN hasheado con bcrypt — 2026-11-27
`usuarios.pin` se guarda con `extensions.crypt`; la app solo sabe si hay PIN
o no. El acceso con correo vive en Supabase Auth y `usuarios.email` es copia
para listarlo.

### Alta pública, pago antes de usar y carga por CSV — 2026-11-30
Cualquiera crea su empresa en /registro; nadie usa el panel sin la
mensualidad al día (/suscripcion), y el admin nuevo pasa por /bienvenida a
cargar equipo, catálogo y clientes por CSV.
**Por qué:** el comprador SaaS de la evaluación no podía darse de alta ni
cargar datos sin que Pedidly metiera SQL.

### Pago simulado hasta tener pasarela — 2026-11-30
`pagos_suscripcion.proveedor = 'simulado'`. Desde 2026-12-08 está encendido
por defecto también en producción (se apaga con `PAGO_SIMULADO_ENABLED=false`)
para que se pueda entrar sin pasarela. Stripe no acepta comercios de Honduras
directo; la pasarela real queda pendiente.

### Importar actualiza, no duplica — 2026-11-30
Productos se identifican por SKU y clientes por nombre del negocio (sin
mayúsculas ni espacios extremos): reimportar actualiza. Las celdas vacías de
clientes no borran lo que había. El stock del CSV entra como ajuste por
conteo, así siempre pasa por `movimientos_inventario`. Productos y clientes
entran en una transacción (todo o nada); el equipo, fila por fila (Auth no
es transaccional).

### Si falta la migración, no se bloquea a nadie — 2026-11-30
`getEstadoCuenta` trata como activa y con bienvenida hecha a una base sin
las tablas nuevas, para no dejar a DIBSA afuera entre el deploy y la
migración.

### La IA propone, la persona confirma — 2026-11-30
El catálogo leído por IA (PDF, Word, Excel, CSV con otras columnas) se
convierte al CSV de la plantilla y pasa por la misma vista previa y
validación que una carga manual; nada se guarda sin confirmar. La IA no
inventa precios ni códigos: sin precio es error visible; sin código, el SKU
sale del nombre (estable, así reimportar actualiza).
Proveedor: Google Gemini (plan gratis, elegido por el usuario 2026-12-01).

### "4.500" es cuatro mil quinientos — 2026-12-09
Al importar, un número con punto y grupos de exactamente 3 dígitos
("4.500", "1.250.000") se toma como separador de miles. "0.500", "4.5" o
"191.10" siguen siendo decimales. **Por qué:** Gemini y algunos Excel
exportan así, y un precio en lempiras no lleva 3 decimales. (Reemplaza el
"caso ambiguo" que leía 4,5.)

### Celdas vacías de productos no borran lo que había — 2026-12-09
Costo y stock mínimo vacíos en una importación conservan el valor actual del
producto (0 si es nuevo). Lo resuelve la app (`completarConExistentes`) antes
de llamar a `importar_productos`. **Por qué:** reimportar una lista de
precios sin costos dejaba todos los costos en 0. Igual que la regla de
clientes del 2026-11-30.

### Sesión validada con getClaims, no getUser — 2026-12-09
El proxy y `getSession` verifican el JWT con `getClaims()` (llaves ES256 del
proyecto, en local). Sin cookie `sb-<ref>-auth-token` el proxy no toca
Supabase. **Por qué:** `getUser` iba a Supabase Auth en cada request (dos
veces por página) y era la mayor parte de la espera. Para cortar el acceso de
un usuario se desactiva su fila en `usuarios` (getSession la lee siempre).

### Funciones de Vercel en pdx1, junto a la base — 2026-12-09
`vercel.json` fija `regions: ["pdx1"]` porque Supabase está en us-west-2.
**Por qué:** desde `iad1` cada consulta cruzaba el país. Si la base se muda,
mover también la región.

### Con sesión, el dominio abre el panel — 2026-12-09
`/` con cookie de sesión redirige a `/home` (que valida y, si no sirve, manda
al login). **Por qué:** escribir el dominio llevaba a la portada y obligaba a
pasar por Entrar → login → panel.

### Se puede pedir sin stock ("bajo pedido") — 2026-12-01
En el portal y en despacho, un producto con stock 0 se puede agregar al
pedido; se muestra "Bajo pedido". El stock se controla al despachar (que
descuenta y puede quedar negativo). Decidido por el usuario: las empresas
suelen cargar el catálogo sin existencias.

### Capas limpias (hexagonal) en el núcleo del pedido — 2026-12-01
Crear pedido se separa en dominio puro (`lib/domain`), puerto
`PedidoRepository`, caso de uso (`lib/aplicacion`) y adaptadores
(`lib/infra`: Supabase y memoria para tests). La server action solo lee el
formulario. Motivo: requisito de clean code de la materia y poder probar las
reglas sin Supabase. El portal ya tenía su propio repositorio
(`lib/data/portal`) y se dejó como estaba.

### La lectura con IA es un microservicio aparte — 2026-12-01
`servicios/importacion-ia` (Node puro, su propio package.json, Dockerfile y
.env) es lo único que habla con Gemini y lo único que tiene
`GEMINI_API_KEY`. La app lo llama por HTTP (`IMPORTACION_IA_URL`) con un token
compartido (`IMPORTACION_IA_TOKEN`) detrás del puerto `LectorArchivosIA`.
Motivo: requisito de microservicios de la materia; además aísla el secreto y
las dependencias pesadas (exceljs, mammoth, SDK de Google) fuera de la app.
El contrato de columnas está duplicado a propósito (cada servicio es dueño
del suyo; la app revalida el CSV igual).


### Login con Google y Microsoft vía Supabase Auth — 2026-12-08
OAuth (PKCE) con los proveedores `google` y `azure` de Supabase. Los botones
son enlaces GET a `/auth/oauth` (no formularios) para no chocar con
`form-action 'self'` de la CSP. No se vincula por correo a mano: Supabase
vincula sola la cuenta si el correo ya existe y está confirmado (todos los
usuarios se crean con `email_confirm: true`). Quien no tiene empresa va a
/registro a crearla. Qué botones se ven: `NEXT_PUBLIC_OAUTH_PROVEEDORES`.
El pago sigue simulado (pedido del usuario).
