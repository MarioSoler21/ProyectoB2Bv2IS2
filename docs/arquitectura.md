# Arquitectura de Pedidly

Pedidly es un SaaS multi-empresa (multi-tenant) para que distribuidoras
reciban y despachen pedidos B2B. Cada distribuidora (tenant) tiene su
catálogo, su cartera de clientes, sus vendedores y su bodega; sus clientes
hacen pedidos desde un link personal, los vendedores cargan pedidos de su
cartera y el equipo de despacho los mueve por el ciclo
`pendiente → confirmado → en preparación → despachado → entregado`, con
descuento automático de inventario.

Es una sola aplicación **Next.js 16 (App Router)** con React 19: las
pantallas son Server Components y las escrituras son Server Actions (no hay
API REST aparte). Los datos viven en **Supabase** (Postgres + Auth). La
lectura de catálogos en PDF, Word o Excel usa **Google Gemini**. El despliegue
previsto es **Vercel**.

| Pieza | Dónde está en el repo |
|---|---|
| Pantallas y Server Actions | `app/` (`(dashboard)/`, `pedidos/[token]/`, `registro/`, `suscripcion/`, `bienvenida/`) |
| Acceso a datos (solo servidor) | `lib/data/`, `lib/supabase/` |
| Permisos por rol | `lib/auth/permisos.ts`, `lib/auth/acceso.ts` |
| Importación CSV / IA | `lib/importacion/` (`csv.ts`, `tipos.ts`, `acciones.ts`, `ia.ts`) |
| Esquema, RLS y funciones de Postgres | `supabase/migrations/` |
| Sesión en cada request | `proxy.ts` → `lib/supabase/middleware.ts` |

## C4 · Nivel 1: Contexto

```mermaid
C4Context
  title Pedidly - Diagrama de contexto

  Person(admin, "Administrador", "Configura la empresa, importa catálogo, clientes y equipo, ve el dashboard")
  Person(vendedor, "Vendedor", "Carga pedidos de su cartera de clientes")
  Person(despacho, "Despacho y bodega", "Confirma, prepara, despacha y entrega pedidos; ajusta stock")
  Person(cliente, "Cliente de la distribuidora", "Pide desde su link personal, sin usuario")

  System(pedidly, "Pedidly", "Pedidos B2B multi-empresa: catálogo, cartera, despacho, inventario y reportes")

  System_Ext(supabase, "Supabase", "Postgres administrado, autenticación y almacenamiento de fotos")
  System_Ext(gemini, "Google Gemini", "Modelo de IA que lee catálogos en PDF, Word o Excel")
  System_Ext(twilio, "Twilio", "Envía recordatorios por WhatsApp a los clientes")
  System_Ext(erp, "ERP de la distribuidora", "SAP Business One, Odoo o Business Central")
  System_Ext(github, "GitHub Actions", "Dispara las tareas programadas y el monitor de salud")

  Rel(admin, pedidly, "Administra", "HTTPS")
  Rel(vendedor, pedidly, "Carga pedidos", "HTTPS")
  Rel(despacho, pedidly, "Despacha pedidos", "HTTPS")
  Rel(cliente, pedidly, "Hace pedidos", "HTTPS")
  Rel(pedidly, supabase, "Guarda datos y autentica", "HTTPS")
  Rel(pedidly, gemini, "Pide leer archivos", "HTTPS")
  Rel(pedidly, twilio, "Envía recordatorios", "HTTPS")
  Rel(pedidly, erp, "Lee productos, precios y existencias", "HTTPS")
  Rel(github, pedidly, "Dispara tareas cada hora y consulta la salud", "HTTPS")
```

## C4 · Nivel 2: Contenedores

```mermaid
C4Container
  title Pedidly - Diagrama de contenedores

  Person(equipo, "Equipo de la distribuidora", "Admin, vendedor, despacho y bodega")
  Person(cliente, "Cliente de la distribuidora", "Entra por /pedidos/[token]")

  System_Boundary(pedidly, "Pedidly") {
    Container(navegador, "Interfaz web (PWA)", "React 19, Tailwind, shadcn/ui, service worker", "Carrito, tablero de despacho, vista previa de importación")
    Container(app, "Aplicación Next.js", "Next.js 16 App Router en Vercel (pdx1)", "Server Components, Server Actions, permisos por rol, rutas /api/health y /api/cron/*")
    Container(ia, "Microservicio importacion-ia", "Node + Docker en Render", "Reparte cada archivo entre equipo, catálogo y clientes; extrae fotos")
    Container(tareas, "Tareas programadas", "GitHub Actions (cron)", "recordatorios.yml, erp.yml y monitor.yml")
    ContainerDb(db, "Base de datos", "Supabase Postgres", "Esquema único con tenant_id y RLS; funciones para estado, stock e importación")
  }

  System_Ext(auth, "Supabase Auth y Storage", "Usuarios, JWT con tenant_id en app_metadata; fotos de productos")
  System_Ext(gemini, "Google Gemini", "Convierte PDF, Word o Excel en filas de la plantilla")
  System_Ext(twilio, "Twilio", "WhatsApp")
  System_Ext(erp, "ERP de la distribuidora", "SAP Business One, Odoo o Business Central (solo lectura)")

  Rel(equipo, navegador, "Usa", "HTTPS")
  Rel(cliente, navegador, "Usa", "HTTPS")
  Rel(navegador, app, "Pide páginas y ejecuta Server Actions", "HTTPS")
  Rel(app, db, "Lee y escribe; llama funciones RPC", "PostgREST")
  Rel(app, auth, "Inicia sesión; sube fotos", "HTTPS")
  Rel(app, ia, "Envía el archivo con token de servicio", "HTTPS")
  Rel(ia, gemini, "Pide leer el archivo", "HTTPS")
  Rel(tareas, app, "Llama /api/cron/* con CRON_SECRET y consulta /api/health", "HTTPS")
  Rel(app, twilio, "Envía recordatorios", "HTTPS")
  Rel(app, erp, "Sincroniza catálogo y existencias", "HTTPS")
```

Desde el diagrama original se agregaron tres piezas, cada una por un motivo:
la lectura con IA salió a un **microservicio** porque es lenta y pesada (y así
la app no depende de Gemini); los **recordatorios por WhatsApp** y la
**sincronización con ERP** corren fuera del camino crítico, disparados por
tareas programadas.

## Decisiones de arquitectura (ADR)

- [ADR-1: Multi-tenant con un solo esquema y Row Level Security en Postgres](adr/0001-multi-tenant-esquema-unico-rls.md)
- [ADR-2: Importación inicial con lector CSV propio donde la IA propone y la persona confirma](adr/0002-importacion-csv-ia-propone-persona-confirma.md)

El detalle del modelo multi-tenant (cómo se resuelve el `tenant_id` del
usuario) sigue en [`arquitectura-multitenant.md`](arquitectura-multitenant.md).
