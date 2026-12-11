-- =============================================================================
-- Integración con Google Sheets (catálogo e inventario)
-- =============================================================================
-- La distribuidora lleva productos, precios y existencias en una hoja de
-- Google. Un script de Apps Script dentro de la hoja (la app da el código
-- listo) le manda las filas a Pedidly: POST /api/integraciones/sheets con un
-- token propio de la empresa. Pedidly nunca lee ni escribe la hoja: solo
-- recibe lo que el script envía, y lo guarda con la misma función que el ERP
-- (sincronizar_productos_erp).
--
-- sheets_conexiones: una por empresa. El token se busca por su hash
-- (sha256); también se guarda cifrado (AES-256-GCM, atado al tenant) para
-- poder volver a mostrar el script completo en el panel. Sin acceso para
-- anon ni authenticated: solo service_role.
-- =============================================================================

create table if not exists public.sheets_conexiones (
  id                bigint generated always as identity primary key,
  tenant_id         bigint not null references public.tenants(id),
  token_hash        text not null,
  token_cifrado     text not null,
  activo            boolean not null default true,
  ultima_recepcion  timestamptz,
  ultimo_estado     text check (ultimo_estado in ('ok', 'error')),
  ultimo_error      text,
  ultimo_resumen    jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint sheets_conexiones_tenant_key unique (tenant_id),
  constraint sheets_conexiones_token_key unique (token_hash)
);

comment on table public.sheets_conexiones is
  'Google Sheets conectado por empresa (la hoja empuja catálogo y existencias). Solo service_role.';
comment on column public.sheets_conexiones.token_hash is
  'sha256 hex del token que manda el Apps Script (Authorization: Bearer).';
comment on column public.sheets_conexiones.token_cifrado is
  'El mismo token cifrado con AES-256-GCM (clave ERP_CREDENCIALES_CLAVE), atado al tenant_id.';

drop trigger if exists trg_sheets_conexiones_set_updated_at on public.sheets_conexiones;
create trigger trg_sheets_conexiones_set_updated_at
  before update on public.sheets_conexiones
  for each row
  execute function public.set_updated_at();

alter table public.sheets_conexiones enable row level security;
alter table public.sheets_conexiones force row level security;
revoke all on public.sheets_conexiones from anon, authenticated;
