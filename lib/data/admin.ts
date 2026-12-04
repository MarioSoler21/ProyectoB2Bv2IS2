import { createAdminClient } from "@/lib/supabase/admin";
import { toBranding, type TenantBranding } from "@/lib/branding";
import { faltaEnLaBase } from "@/lib/data/sin-migrar";
import { leerFormaPedido, type FormaPedido } from "@/lib/pedido/forma-pedido";

/**
 * Lecturas para el panel /admin. Server-only, scoped explícitamente por
 * tenant_id (viene de lib/session.ts). A diferencia de lib/data/catalogo.ts,
 * acá se traen TODAS las filas (activas e inactivas) y todas las columnas
 * editables.
 */

/** Lo que el panel ve de un usuario. El PIN nunca sale del servidor: solo si tiene. */
export type UsuarioRow = {
  id: number;
  nombre: string;
  rol: string;
  telefono: string | null;
  email: string | null;
  tiene_pin: boolean;
  activo: boolean;
  auth_user_id: string | null;
  created_at: string;
};

export type ClienteRow = {
  id: number;
  nombre_negocio: string;
  nombre_contacto: string | null;
  telefono: string | null;
  direccion: string | null;
  zona_id: number | null;
  tipo_cliente: string | null;
  notas: string | null;
  token_unico: string;
  vendedor_id: number | null;
  activo: boolean;
};

export type ProductoRow = {
  id: number;
  sku: string;
  nombre: string;
  categoria_id: number | null;
  unidad_medida: string;
  precio: number;
  costo: number;
  stock_actual: number;
  stock_minimo: number;
  activo: boolean;
  /** Forma de pedir propia; null = usa la de su categoría. */
  forma_pedido: FormaPedido | null;
};

export type ZonaRow = {
  id: number;
  nombre: string;
  descripcion: string | null;
  orden: number;
  activa: boolean;
};

export type CategoriaRow = {
  id: number;
  nombre: string;
  /** Forma de pedir de sus productos; null = de a 1, como siempre. */
  forma_pedido: FormaPedido | null;
};

export type TenantRow = {
  id: number;
  nombre_empresa: string;
  slug: string;
  plan: string;
  activo: boolean;
  nombre_app: string | null;
  subtitulo_app: string | null;
  mensaje_portal: string | null;
  logo_url: string | null;
  color_primario: string | null;
  color_secundario: string | null;
  color_sidebar: string | null;
};

const TENANT_COLS =
  "id, nombre_empresa, slug, plan, activo, nombre_app, subtitulo_app, mensaje_portal, logo_url, color_primario, color_secundario, color_sidebar";

export async function listUsuarios(tenantId: string): Promise<UsuarioRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("usuarios")
    .select("id, nombre, rol, telefono, email, pin, activo, auth_user_id, created_at")
    .eq("tenant_id", tenantId)
    .order("activo", { ascending: false })
    .order("nombre");
  if (error) throw error;
  return data.map(({ pin, ...usuario }) => ({ ...usuario, tiene_pin: pin !== null }));
}

export type VendedorOpcion = { id: number; nombre: string };

/** Vendedores activos del tenant: a quién se le puede asignar un cliente. */
export async function listVendedores(tenantId: string): Promise<VendedorOpcion[]> {
  const { data, error } = await createAdminClient()
    .from("usuarios")
    .select("id, nombre")
    .eq("tenant_id", tenantId)
    .eq("rol", "vendedor")
    .eq("activo", true)
    .order("nombre");
  if (error) throw error;
  return data;
}

export async function listClientes(tenantId: string): Promise<ClienteRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("clientes")
    .select(
      "id, nombre_negocio, nombre_contacto, telefono, direccion, zona_id, tipo_cliente, notas, token_unico, vendedor_id, activo",
    )
    .eq("tenant_id", tenantId)
    .order("activo", { ascending: false })
    .order("nombre_negocio");
  if (error) throw error;
  return data as ClienteRow[];
}

const COLUMNAS_PRODUCTO_ADMIN =
  "id, sku, nombre, categoria_id, unidad_medida, precio, costo, stock_actual, stock_minimo, activo";

export async function listProductos(tenantId: string): Promise<ProductoRow[]> {
  const consultar = (columnas: string) =>
    createAdminClient()
      .from("productos")
      .select(columnas)
      .eq("tenant_id", tenantId)
      .order("activo", { ascending: false })
      .order("nombre");

  let { data, error } = await consultar(`${COLUMNAS_PRODUCTO_ADMIN}, forma_pedido`);
  // Sin la migración 20261204100001 no hay forma de pedir: se listan igual.
  if (faltaEnLaBase(error)) ({ data, error } = await consultar(COLUMNAS_PRODUCTO_ADMIN));
  if (error) throw error;
  return (data as unknown as (Omit<ProductoRow, "forma_pedido"> & { forma_pedido?: unknown })[]).map(
    (p) => ({ ...p, forma_pedido: leerFormaPedido(p.forma_pedido) }),
  );
}

export async function listZonas(tenantId: string): Promise<ZonaRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("zonas")
    .select("id, nombre, descripcion, orden, activa")
    .eq("tenant_id", tenantId)
    .order("orden")
    .order("nombre");
  if (error) throw error;
  return data as ZonaRow[];
}

export async function listCategorias(tenantId: string): Promise<CategoriaRow[]> {
  const consultar = (columnas: string) =>
    createAdminClient()
      .from("categorias_producto")
      .select(columnas)
      .eq("tenant_id", tenantId)
      .order("nombre");

  let { data, error } = await consultar("id, nombre, forma_pedido");
  if (faltaEnLaBase(error)) ({ data, error } = await consultar("id, nombre"));
  if (error) throw error;
  return (data as unknown as { id: number; nombre: string; forma_pedido?: unknown }[]).map((c) => ({
    ...c,
    forma_pedido: leerFormaPedido(c.forma_pedido),
  }));
}

export async function getTenant(tenantId: string): Promise<TenantRow | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("tenants")
    .select(TENANT_COLS)
    .eq("id", tenantId)
    .maybeSingle();
  if (error) throw error;
  return (data as TenantRow) ?? null;
}

/** Branding resuelto (con defaults aplicados) para el shell del dashboard. */
export async function getTenantBranding(
  tenantId: string,
): Promise<TenantBranding> {
  const row = await getTenant(tenantId);
  return toBranding(row);
}

/** Contadores para el hub de /admin. */
export async function getAdminCounts(tenantId: string) {
  const supabase = createAdminClient();
  const tablas = [
    "usuarios",
    "clientes",
    "productos",
    "zonas",
    "categorias_producto",
  ] as const;
  const entries = await Promise.all(
    tablas.map(async (t) => {
      const { count, error } = await supabase
        .from(t)
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId);
      if (error) throw error;
      return [t, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<
    (typeof tablas)[number],
    number
  >;
}
