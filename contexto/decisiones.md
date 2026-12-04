# Decisiones

Cada decisión: qué se decidió, por qué, y fecha. Si una decisión cambia, no se
borra: se marca como reemplazada y se agrega la nueva.

---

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
`pagos_suscripcion.proveedor = 'simulado'`. En producción solo se permite
con `PAGO_SIMULADO_ENABLED=true`. Stripe no acepta comercios de Honduras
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

### Se puede pedir sin stock ("bajo pedido") — 2026-12-01
En el portal y en despacho, un producto con stock 0 se puede agregar al
pedido; se muestra "Bajo pedido". El stock se controla al despachar (que
descuenta y puede quedar negativo). Decidido por el usuario: las empresas
suelen cargar el catálogo sin existencias.

### Forma de pedir configurable por producto (nuevo rumbo multi-rubro) — 2026-12-04
La forma de pedir (por unidad, por medida, por peso, por caja o paquete)
depende del **producto**: se configura en la categoría y un producto puntual
la puede cambiar. No depende del cliente. Se diseña genérica, para cualquier
rubro (líquidos, telas, carnes y granos, bebidas, etc.).
**Por qué:** abre Pedidly a distribuidoras de otros rubros sin hacer una
pantalla distinta para cada una.

### Cómo se configura y cómo se valida la forma de pedir — 2026-12-04
- El admin elige una **plantilla con vista previa en vivo**, no arma la
  pantalla con un editor libre (sería caro y difícil de validar).
- Se guarda en `forma_pedido` (jsonb) de `categorias_producto` y `productos`:
  `{tipo, paso, minimo, decimales}`. Si está vacía, se pide como siempre
  (de a 1, hasta 2 decimales). Reglas en `lib/pedido/forma-pedido.ts`.
- En "por caja" la cantidad tiene que ser múltiplo del paquete. En las demás
  formas, el paso solo marca cuánto mueve el + / −.
- El servidor vuelve a validar en el portal del cliente y en el pedido del
  vendedor. **Despacho no se valida** a propósito: lo edita personal interno
  y en la fase 3 va a anotar el peso real.
- Si la migración no está aplicada, la app sigue andando como antes.

### Decisiones de producto para las fases siguientes — 2026-12-04
- **Stock:** uno solo por producto. Las variantes (color, estampado) solo se
  anotan en el pedido.
- **Líquidos:** cada presentación (galón, litro, tambo) es otro producto con
  su SKU y su precio. En pantalla se muestran agrupados.
- **Peso:** el cliente ve un total aproximado y el precio se ajusta al
  despachar con el peso real.
- **Opciones por línea:** lista de opciones definida por el admin y nota
  libre. **No cambian el precio.**
- **Vendedor:** ve la misma forma de pedir que el cliente.
- **Plantillas por rubro al registrarse:** más adelante.
