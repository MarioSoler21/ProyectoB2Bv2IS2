# ADR-1: Multi-tenant con un solo esquema y Row Level Security en Postgres

## Estado

Aceptado

## Contexto

Pedidly atiende a varias distribuidoras con el mismo código. Cada una debe
ver solo su catálogo, sus clientes, sus pedidos y su inventario, y dar de
alta una empresa nueva tiene que ser un registro desde `/registro`, no un
despliegue nuevo. La base es Supabase (Postgres administrado), que cobra por
proyecto y trae Row Level Security (RLS) integrado con su autenticación.

Las opciones eran: una base de datos por empresa, un schema de Postgres por
empresa, o un solo esquema con una columna `tenant_id` en cada tabla.

## Decisión

Un solo esquema compartido. Cada tabla de negocio (`usuarios`, `clientes`,
`zonas`, `productos`, `pedidos`, `movimientos_inventario`, `facturas`, …)
lleva `tenant_id`, y el aislamiento lo hace Postgres:

- `public.current_tenant_id()` lee el `tenant_id` del JWT
  (`app_metadata`, que solo escribe el servidor) y cada tabla tiene la policy
  `tenant_isolation` con `force row level security`
  (`supabase/migrations/20260902100011_current_tenant_id_and_rls.sql`).
- El trigger `trg_10_set_tenant_id` completa el `tenant_id` al insertar, así
  no se puede crear una fila sin empresa
  (`supabase/migrations/20260902100012_auto_tenant_id_trigger.sql`).
- En el servidor, las consultas que usan el cliente con `service_role`
  (`lib/supabase/admin.ts`, que salta RLS) filtran siempre por el
  `tenant_id` de la sesión (`getSession()` en `lib/session.ts`).

## Consecuencias

**Positivas**

- Una migración actualiza a todas las empresas a la vez; el esquema no se
  multiplica por cliente.
- Alta de empresa = una fila en `tenants` (`app/registro/actions.ts` llama a
  la función `crear_empresa_con_admin`);
  el costo de infraestructura no crece con cada distribuidora.
- Aunque una consulta con la clave de usuario olvide el filtro, Postgres
  igual limita las filas a su empresa.
- Los reportes y el dashboard (`lib/data/reportes.ts`) son consultas normales
  filtradas por `tenant_id`, sin cruzar bases.

**Negativas**

- Un error en una policy puede mostrar datos de otra empresa; por eso todas
  las tablas usan `force row level security` y hay datos de prueba con dos
  empresas distintas para comprobarlo.
- Gran parte del código de servidor usa `service_role`, que **no** pasa por
  RLS: ahí el aislamiento depende de que cada función reciba y filtre el
  `tenant_id` de la sesión. Es la parte que más hay que revisar en cada PR.
- Todas las empresas comparten tablas e índices: una empresa muy grande
  afecta el rendimiento de las demás y no se puede restaurar el respaldo de
  una sola empresa por separado.
- Cada tabla nueva tiene que agregarse a la lista de la policy y del trigger,
  o queda sin aislamiento.
