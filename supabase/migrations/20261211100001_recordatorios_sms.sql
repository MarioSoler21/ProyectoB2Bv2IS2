-- =============================================================================
-- Recordatorios por SMS
-- =============================================================================
-- Si hoy era el día de pedido de un cliente (tiene plantilla para este día o
-- suele pedir este día de la semana) y a la hora configurada todavía no
-- pidió, se le manda un SMS con el enlace de su portal.
--
-- tenants: cada empresa lo enciende, elige la hora y el texto.
-- clientes: cada cliente puede quedar fuera ("no enviar recordatorios").
-- recordatorios_sms: un registro por cliente y día. La restricción única
-- impide mandar dos veces el mismo día aunque el proceso corra varias veces.
-- =============================================================================

alter table public.tenants
  add column if not exists recordatorios_activo  boolean not null default false,
  add column if not exists recordatorios_hora    smallint not null default 14
    check (recordatorios_hora between 6 and 19),
  add column if not exists recordatorios_mensaje text;

comment on column public.tenants.recordatorios_activo is
  'Enciende el SMS "hoy es tu día de pedido" para los clientes que no pidieron.';
comment on column public.tenants.recordatorios_hora is
  'Hora de Honduras (6-19) desde la que se envía el recordatorio.';
comment on column public.tenants.recordatorios_mensaje is
  'Texto del SMS con {negocio}, {contacto}, {empresa} y {enlace}. Null = texto por defecto.';

alter table public.clientes
  add column if not exists recibir_recordatorios boolean not null default true;

comment on column public.clientes.recibir_recordatorios is
  'false = este cliente no recibe recordatorios por SMS.';

create table if not exists public.recordatorios_sms (
  id            bigint generated always as identity primary key,
  tenant_id     bigint not null references public.tenants(id),
  cliente_id    bigint not null references public.clientes(id),
  fecha         date not null,
  telefono      text not null,
  estado        text not null default 'pendiente'
                  check (estado in ('pendiente', 'enviado', 'simulado', 'fallido')),
  proveedor_id  text,
  error         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint recordatorios_sms_cliente_fecha_key unique (tenant_id, cliente_id, fecha)
);

comment on table public.recordatorios_sms is
  'Un recordatorio por SMS por cliente y día: a quién, cuándo y si salió.';
comment on column public.recordatorios_sms.proveedor_id is
  'Id del mensaje en el proveedor de SMS (Twilio), para rastrearlo.';

create index if not exists idx_recordatorios_sms_tenant_fecha
  on public.recordatorios_sms (tenant_id, fecha desc);

drop trigger if exists trg_recordatorios_sms_set_updated_at on public.recordatorios_sms;
create trigger trg_recordatorios_sms_set_updated_at
  before update on public.recordatorios_sms
  for each row
  execute function public.set_updated_at();

alter table public.recordatorios_sms enable row level security;
alter table public.recordatorios_sms force row level security;
drop policy if exists tenant_isolation on public.recordatorios_sms;
create policy tenant_isolation on public.recordatorios_sms
  for all
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());

-- El proceso busca "¿pidió hoy?" por cliente y fecha de creación.
create index if not exists idx_pedidos_tenant_cliente_created
  on public.pedidos (tenant_id, cliente_id, created_at desc);
