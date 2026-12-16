-- =============================================================================
-- Crédito básico y cuentas por cobrar
-- =============================================================================
-- clientes.condicion_pago: con qué condición entran sus pedidos por defecto
--   (contado o crédito). El vendedor puede cambiarla al crear el pedido.
-- pedidos.condicion_pago: contado o crédito. Si el insert no la trae, el
--   trigger toma la del cliente (así el portal y cualquier otro origen quedan
--   cubiertos sin tocar su código).
-- abonos_cliente: pagos que hace el cliente a su cuenta. Se anulan, nunca se
--   borran.
--
-- Deuda de un cliente = pedidos a crédito despachados o entregados − abonos
-- no anulados (la regla vive en lib/domain/cuentas.ts).
--
-- No usa la tabla public.pagos (migración 009): ahí cada pago exige una
-- factura, y en el crédito básico el abono es a la cuenta del cliente.
-- =============================================================================

alter table public.clientes
  add column if not exists condicion_pago text not null default 'contado'
    check (condicion_pago in ('contado', 'credito'));

comment on column public.clientes.condicion_pago is
  'Condición por defecto de sus pedidos: contado o credito.';

alter table public.pedidos
  add column if not exists condicion_pago text;

update public.pedidos set condicion_pago = 'contado' where condicion_pago is null;

alter table public.pedidos
  alter column condicion_pago set not null,
  drop constraint if exists pedidos_condicion_pago_check,
  add constraint pedidos_condicion_pago_check check (condicion_pago in ('contado', 'credito'));

comment on column public.pedidos.condicion_pago is
  'contado o credito. Sin valor en el insert, toma la del cliente (trigger).';

-- Sin default a propósito: el trigger la completa con la del cliente. NOT NULL
-- se verifica después de los triggers BEFORE.
create or replace function public.set_condicion_pago_pedido()
returns trigger
language plpgsql
as $$
begin
  if new.condicion_pago is null then
    select c.condicion_pago
      into new.condicion_pago
      from public.clientes c
     where c.id = new.cliente_id;
    new.condicion_pago := coalesce(new.condicion_pago, 'contado');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_30_set_condicion_pago on public.pedidos;
create trigger trg_30_set_condicion_pago
  before insert on public.pedidos
  for each row
  execute function public.set_condicion_pago_pedido();

create index if not exists idx_pedidos_tenant_cliente_credito
  on public.pedidos (tenant_id, cliente_id)
  where condicion_pago = 'credito';

-- ---------------------------------------------------------------------------

create table if not exists public.abonos_cliente (
  id              bigint generated always as identity primary key,
  tenant_id       bigint not null references public.tenants(id),
  cliente_id      bigint not null references public.clientes(id),
  monto           numeric(12, 2) not null check (monto > 0),
  fecha           date not null default (now() at time zone 'America/Tegucigalpa')::date,
  metodo          text not null default 'efectivo'
                    check (metodo in ('efectivo', 'transferencia', 'deposito', 'cheque', 'otro')),
  referencia      text,
  notas           text,
  registrado_por  bigint references public.usuarios(id),
  anulado         boolean not null default false,
  anulado_por     bigint references public.usuarios(id),
  anulado_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.abonos_cliente is
  'Pagos del cliente a su cuenta (crédito básico). Se anulan, nunca DELETE.';
comment on column public.abonos_cliente.referencia is
  'Número de transferencia, depósito o cheque.';

create index if not exists idx_abonos_cliente_tenant_cliente
  on public.abonos_cliente (tenant_id, cliente_id, fecha desc);

drop trigger if exists trg_abonos_cliente_set_updated_at on public.abonos_cliente;
create trigger trg_abonos_cliente_set_updated_at
  before update on public.abonos_cliente
  for each row
  execute function public.set_updated_at();

alter table public.abonos_cliente enable row level security;
alter table public.abonos_cliente force row level security;
drop policy if exists tenant_isolation on public.abonos_cliente;
create policy tenant_isolation on public.abonos_cliente
  for all
  using (tenant_id = public.current_tenant_id())
  with check (tenant_id = public.current_tenant_id());
