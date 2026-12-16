-- =============================================================================
-- WhatsApp: recordatorios por WhatsApp y confirmación automática del pedido
-- =============================================================================
-- tenants.recordatorios_canal: cada empresa elige si el recordatorio "hoy es
--   tu día de pedido" sale por SMS o por WhatsApp.
-- tenants.whatsapp_confirmacion_activo: al crearse un pedido, se le manda al
--   cliente la confirmación por WhatsApp.
-- recordatorios_sms.canal: por dónde salió cada recordatorio.
-- confirmaciones_whatsapp: una por pedido (la restricción única impide
--   mandarla dos veces aunque se reintente).
--
-- Sin número de WhatsApp Business en Twilio, todo queda como "simulado".
-- =============================================================================

alter table public.tenants
  add column if not exists recordatorios_canal text not null default 'sms'
    check (recordatorios_canal in ('sms', 'whatsapp')),
  add column if not exists whatsapp_confirmacion_activo boolean not null default false;

comment on column public.tenants.recordatorios_canal is
  'Por dónde sale el recordatorio de día de pedido: sms o whatsapp.';
comment on column public.tenants.whatsapp_confirmacion_activo is
  'true = al crearse un pedido, el cliente recibe la confirmación por WhatsApp.';

alter table public.recordatorios_sms
  add column if not exists canal text not null default 'sms'
    check (canal in ('sms', 'whatsapp'));

comment on column public.recordatorios_sms.canal is
  'Por dónde salió el recordatorio: sms o whatsapp.';

create table if not exists public.confirmaciones_whatsapp (
  id            bigint generated always as identity primary key,
  tenant_id     bigint not null references public.tenants(id),
  pedido_id     bigint not null references public.pedidos(id),
  telefono      text not null,
  estado        text not null default 'pendiente'
                  check (estado in ('pendiente', 'enviado', 'simulado', 'fallido')),
  proveedor_id  text,
  error         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint confirmaciones_whatsapp_pedido_key unique (tenant_id, pedido_id)
);

comment on table public.confirmaciones_whatsapp is
  'Confirmación por WhatsApp de cada pedido: a quién, si salió y el id del proveedor.';

create index if not exists idx_confirmaciones_whatsapp_tenant_created
  on public.confirmaciones_whatsapp (tenant_id, created_at desc);

drop trigger if exists trg_confirmaciones_whatsapp_set_updated_at on public.confirmaciones_whatsapp;
create trigger trg_confirmaciones_whatsapp_set_updated_at
  before update on public.confirmaciones_whatsapp
  for each row
  execute function public.set_updated_at();

alter table public.confirmaciones_whatsapp enable row level security;
alter table public.confirmaciones_whatsapp force row level security;
drop policy if exists tenant_isolation on public.confirmaciones_whatsapp;
create policy tenant_isolation on public.confirmaciones_whatsapp
  for all
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());
