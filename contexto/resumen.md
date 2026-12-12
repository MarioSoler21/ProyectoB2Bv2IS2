# Resumen general de Pedidly

Foto de todo lo hecho hasta hoy, para arrancar una sesión nueva (con Claude o
sin él) sin leer toda la bitácora. El detalle de cada punto está en
[`bitacora.md`](bitacora.md), el porqué en [`decisiones.md`](decisiones.md) y
lo que falta en [`pendientes.md`](pendientes.md).

_Última actualización: 2026-12-10_

---

## 1. Qué es

SaaS de pedidos B2B para distribuidoras (ferreterías, alimentos, etc.).
Multi-tenant: cada empresa tiene `tenant_id` en todas las tablas + Row Level
Security en Postgres. Roles: admin, vendedor, bodega/despacho; el cliente
final pide por un link con token, sin cuenta.

## 2. Dónde vive

| Pieza | Dónde |
|---|---|
| App (Next.js 16.3, React 19, Tailwind + shadcn) | Vercel, región `pdx1` |
| Dominio | **https://www.pedidly.app** (`pedidly.app` y la URL vieja `.vercel.app` redirigen ahí). Ojo: es `.app`, no `.com` |
| Base de datos y login | Supabase (Postgres + Auth), us-west-2 |
| Microservicio de lectura con IA (Gemini) | `servicios/importacion-ia`, desplegado en Render (salud en `/salud`) |
| Código | GitHub, rama `main` con PRs; CI en GitHub Actions (lint, tipos, tests con cobertura, build) |

Variables clave en Vercel (sin valores acá): `NEXT_PUBLIC_SITE_URL`,
`IMPORTACION_IA_URL`, `IMPORTACION_IA_TOKEN`, `PAGO_SIMULADO_ENABLED`,
`NEXT_PUBLIC_OAUTH_PROVEEDORES`.

## 3. Lo que está hecho (por área)

### Entrada y alta
- [x] Portada informativa en `/`, corta y pensada para móvil: IA, públicos, pasos, rubros que rotan, integraciones, planes y preguntas, en azul marino de la marca.
- [x] Registro → elegir plan → pago (**simulado**, no hay pasarela real) → bienvenida → panel. El bloqueo por mensualidad está en `lib/cuenta.ts`.
- [x] Login con correo y contraseña y con Google vía Supabase. Microsoft solo tiene el botón, no está activado.
- [x] Con sesión, `/` abre el panel directo.

### Carga inicial (importación)
- [x] Plantillas CSV de equipo, catálogo y clientes.
- [x] Lectura con IA de PDF, Word, Excel o CSV:
  - El microservicio reparte cada archivo entre equipo, catálogo y clientes (`tipo=auto`).
  - Las fotos de productos se sacan del archivo; la IA solo señala a qué producto va cada una.
- [x] Se suben **todos los archivos juntos**:
  - Una tarjeta por archivo con su estado.
  - Pestañas Equipo / Catálogo / Clientes, con la tabla tal como se verá en la app.
  - Las filas con problema aparecen en rojo, se pueden quitar filas y "Guardar todo" guarda en un paso.
  - Componentes: `components/importacion/importador-multiple.tsx` y `tabla-previa.tsx`. Lógica en `lib/importacion/lote.ts`.
- [x] Reimportar actualiza por SKU o nombre y no duplica. Las celdas vacías no borran datos que ya estaban; "4.500" se lee como 4500.

### Operación
- [x] Permisos por rol en una matriz única, chequeados en el servidor.
- [x] Ciclo completo del pedido:
  - Creado → despachado → entregado, o anulado.
  - Deshacer un despacho dentro de 15 minutos.
  - Editar un pedido guarda historial y no cambia el precio pactado.
- [x] Stock: baja al despachar y admite entradas y ajustes. Se puede pedir sin stock ("bajo pedido").
- [x] Cartera por vendedor: el vendedor ve solo sus clientes y la venta queda a su nombre.
- [x] Tablero de despacho, dashboard con gráficos y descargas en PDF.
- [x] Fotos de productos: bucket `productos` en Supabase Storage, más miniatura y campo de foto en Admin → Productos.
- [x] Productos sin foto muestran una ilustración genérica según su tipo (`lib/producto/ilustracion.ts`), así no quedan huecos en blanco.

### Portal del cliente (`/pedidos/<token>/cliente`)
- [x] Catálogo a la vista en tarjetas con foto, chips de categoría, botones +/− y barra "Tu pedido".
- [x] Búsqueda tolerante a errores: "cemnto" encuentra cemento y acepta abreviaturas dentro de una sola palabra, como "cmto".
- [x] Pedido sugerido según el día. El orden de prioridad es:
  - Plantilla manual de ese día (Admin → Clientes → ícono de calendario).
  - Lo habitual de ese día de la semana.
  - El último pedido.
- [x] El link del portal siempre sale con el dominio oficial (`NEXT_PUBLIC_SITE_URL`).

### Calidad, rendimiento y producción
- [x] Arquitectura en capas (hexagonal + Repository) en el núcleo del pedido y en el microservicio. Hay ADRs y diagramas C4 en `docs/`.
- [x] PWA, SEO (canonical, OG, sitemap, robots), headers de seguridad y `GET /api/health`.
- [x] Tests: `npm test` en la app y `npm run servicio:ia:test` en el microservicio. Cobertura con lcov; los reportes van a SonarCloud.
- [x] Rendimiento:
  - La sesión se valida en local con `getClaims` y se resuelve en un solo viaje a la base.
  - Las funciones de Vercel corren en `pdx1`, junto a la base.
  - Hay pantallas de carga y de error en el panel.
- [x] Diagnóstico de lentitud progresiva (2026-12-09):
  - No hay fugas de memoria.
  - Lo lento es lo que crece con los datos: descargas, despacho, dashboard y faltan índices.
  - El plan de arreglo está en `pendientes.md`, todavía sin aplicar.

## 4. Lo más importante que falta

Detalle y orden completo en [`pendientes.md`](pendientes.md).

1. **Rendimiento:** índices en `pedidos`/`pedido_items`, limitar `/descargas` y despacho, agregados del dashboard en SQL, quitar dependencias sin uso.
2. **Pasarela de pago real.** Hoy `PAGO_SIMULADO_ENABLED` deja entrar sin pagar.
3. **Login:** probar Google en www.pedidly.app y agregar `pedidly.app` como dominio autorizado en la pantalla de consentimiento de Google. Microsoft falta registrarlo en Entra.
4. **Importación:**
   - Los usuarios de bodega sin correo se duplican al reimportar.
   - Si la IA varía el nombre de un cliente, se crea un cliente nuevo.
5. **Roadmap comercial:** crédito y cuentas por cobrar, listas de precios, factura SAR, avisos por WhatsApp y margen por producto.

## 5. Cómo trabajar en este repo

- Antes de tocar código de Next leer `node_modules/next/dist/docs/`: esta versión de Next cambió APIs (ver `AGENTS.md`).
- Nada directo a `main`: cada cambio va en una rama, después PR y merge.
- Al desplegar algo que toca la IA, primero Render (microservicio) y después Vercel (app).
- El repo está en OneDrive, lo que hace lento `next dev`. Para trabajo largo conviene un worktree fuera de OneDrive.
- Al terminar cada tarea, actualizar `contexto/`: `bitacora.md`, `decisiones.md`, `pendientes.md` y este resumen si cambió algo grande.
- Nunca escribir claves, contraseñas, correos ni datos de clientes reales en `contexto/`.
- Empresa de prueba: "Ferretería Arcoíris (prueba)". Los archivos de ejemplo para importar están en `catalogos-prueba/`.
