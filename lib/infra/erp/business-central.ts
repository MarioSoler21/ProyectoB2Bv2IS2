/**
 * CAPA: Adaptador. Microsoft Dynamics 365 Business Central, API v2.0.
 *
 * Según la documentación oficial (learn.microsoft.com):
 *  - Token de servicio a servicio (client credentials):
 *    POST https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token con
 *    grant_type=client_credentials, client_id, client_secret y
 *    scope=https://api.businesscentral.dynamics.com/.default.
 *  - Base: https://api.businesscentral.dynamics.com/v2.0/{tenant}/{entorno}/api/v2.0
 *  - GET /companies (id, name, displayName) y
 *    GET /companies({id})/items: number, displayName, type
 *    (Inventory/Service/Non-Inventory), itemCategoryCode, blocked,
 *    baseUnitOfMeasureCode, unitPrice, inventory (solo lectura).
 *  - Paginado del servidor: se sigue @odata.nextLink. 429 = demasiados
 *    pedidos, se reintenta con espera.
 */

import type { ConectorErp } from "@/lib/aplicacion/sincronizar-erp";
import type { ProductoErp } from "@/lib/domain/erp";
import type { ConfigBc, SecretosBc } from "@/lib/validation/erp";
import { ErrorErp, MAXIMO_ARTICULOS, leerJson, pedir, texto, type Fetch } from "./http";

const ERP = "Business Central";
const API = "https://api.businesscentral.dynamics.com";
const LOGIN = "https://login.microsoftonline.com";

type Coleccion<T> = { value?: T[]; "@odata.nextLink"?: string };
type Compania = { id: string; name?: string; displayName?: string };
type ItemBc = {
  number?: string;
  displayName?: string;
  type?: string;
  itemCategoryCode?: string;
  blocked?: boolean;
  baseUnitOfMeasureCode?: string;
  unitPrice?: number;
  inventory?: number;
};

const CAMPOS_ITEM = "number,displayName,type,itemCategoryCode,blocked,baseUnitOfMeasureCode,unitPrice,inventory";

export function itemBcAProducto(item: ItemBc, categorias: Map<string, string>): ProductoErp {
  const codigo = item.itemCategoryCode?.trim();
  return {
    sku: texto(item.number),
    nombre: texto(item.displayName),
    categoria: codigo ? (categorias.get(codigo) ?? codigo) : null,
    unidad: item.baseUnitOfMeasureCode ?? null,
    precio: typeof item.unitPrice === "number" ? item.unitPrice : null,
    // Los artículos que no son de inventario no llevan existencias.
    stock: item.type === "Inventory" && typeof item.inventory === "number" ? item.inventory : null,
    activo: item.blocked !== true,
  };
}

/** Elige la compañía por id, nombre o nombre visible; sin dato, la única que haya. */
export function elegirCompania(companias: Compania[], buscada: string | undefined): Compania {
  if (buscada) {
    const b = buscada.trim().toLowerCase();
    const c = companias.find(
      (x) => x.id.toLowerCase() === b || x.name?.toLowerCase() === b || x.displayName?.toLowerCase() === b,
    );
    if (!c) throw new ErrorErp(`No se encontró la compañía "${buscada}" en ${ERP}. Hay: ${nombres(companias)}.`);
    return c;
  }
  if (companias.length === 1) return companias[0];
  if (companias.length === 0) throw new ErrorErp(`El entorno de ${ERP} no tiene compañías visibles para esta aplicación.`);
  throw new ErrorErp(`El entorno tiene varias compañías; indicá cuál usar. Hay: ${nombres(companias)}.`);
}

const nombres = (cs: Compania[]) => cs.map((c) => c.name ?? c.displayName ?? c.id).join(", ");

export function conectorBusinessCentral(config: ConfigBc, secretos: SecretosBc, fetcher: Fetch = fetch): ConectorErp {
  const base = `${API}/v2.0/${encodeURIComponent(config.tenant)}/${encodeURIComponent(config.entorno)}/api/v2.0`;
  let token: { valor: string; vence: number } | null = null;

  async function obtenerToken(): Promise<string> {
    if (token && token.vence > Date.now() + 60_000) return token.valor;
    const res = await pedir(
      fetcher,
      `${LOGIN}/${encodeURIComponent(config.tenant)}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: secretos.clientId,
          client_secret: secretos.clientSecret,
          scope: `${API}/.default`,
        }),
      },
      "Microsoft Entra ID",
    );
    const r = await leerJson<{ access_token?: string; expires_in?: number }>(res, "Microsoft Entra ID", "pedir el token");
    if (!r.access_token) throw new ErrorErp("Microsoft Entra ID no devolvió un token de acceso.");
    token = { valor: r.access_token, vence: Date.now() + (r.expires_in ?? 3600) * 1000 };
    return token.valor;
  }

  async function get<T>(url: string, que: string): Promise<T> {
    // Solo se siguen enlaces del propio API de Business Central.
    if (!url.startsWith(`${API}/`)) throw new ErrorErp(`${ERP} devolvió un enlace de paginado inesperado.`);
    const res = await pedir(
      fetcher,
      url,
      { headers: { Authorization: `Bearer ${await obtenerToken()}`, Accept: "application/json" } },
      ERP,
    );
    return leerJson<T>(res, ERP, que);
  }

  async function todas<T>(url: string, que: string): Promise<T[]> {
    const filas: T[] = [];
    let siguiente: string | undefined = url;
    while (siguiente && filas.length < MAXIMO_ARTICULOS) {
      const pagina: Coleccion<T> = await get<Coleccion<T>>(siguiente, que);
      filas.push(...(pagina.value ?? []));
      siguiente = pagina["@odata.nextLink"];
    }
    return filas;
  }

  async function compania(): Promise<Compania> {
    const r = await get<Coleccion<Compania>>(`${base}/companies?$select=id,name,displayName`, "listar compañías");
    return elegirCompania(r.value ?? [], config.compania);
  }

  return {
    async probar() {
      const c = await compania();
      return `${ERP} · ${config.entorno} · ${c.displayName || c.name || c.id}`;
    },

    async productos() {
      const c = await compania();
      const ruta = `${base}/companies(${c.id})`;

      // Los nombres de categoría son un adorno: si no se pueden leer, se usa el código.
      const categorias = new Map<string, string>();
      try {
        for (const cat of await todas<{ code?: string; displayName?: string }>(
          `${ruta}/itemCategories?$select=code,displayName`,
          "leer categorías",
        )) {
          if (cat.code) categorias.set(cat.code, cat.displayName || cat.code);
        }
      } catch {
        // seguir con los códigos
      }

      const items = await todas<ItemBc>(`${ruta}/items?$select=${CAMPOS_ITEM}`, "leer artículos");
      return items.filter((i) => i.type !== "Service").map((i) => itemBcAProducto(i, categorias));
    },
  };
}
