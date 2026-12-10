/**
 * CAPA: Adaptador. SAP Business One por Service Layer (OData v4, /b1s/v2).
 *
 * Según la referencia oficial del Service Layer:
 *  - POST {url}/Login con {CompanyDB, UserName, Password} abre sesión y deja
 *    las cookies B1SESSION (obligatoria) y ROUTEID (afinidad); la sesión
 *    vence a los 30 min sin uso. POST {url}/Logout la cierra.
 *  - Las colecciones admiten $select, $filter, $orderby, $top y $skip.
 * Campos (objeto Items del DI API, mismos nombres en el Service Layer):
 * ItemCode, ItemName, ItemsGroupCode, SalesUnit, SalesItem, Valid, Frozen,
 * QuantityOnStock (total en bodegas) y la lista de precios (PriceList, Price).
 * ItemGroups: Number y GroupName.
 */

import type { ConectorErp } from "@/lib/aplicacion/sincronizar-erp";
import type { ProductoErp } from "@/lib/domain/erp";
import type { ConfigSap, SecretosSap } from "@/lib/validation/erp";
import { ErrorErp, MAXIMO_ARTICULOS, leerJson, pedir, texto, type Fetch } from "./http";

const ERP = "SAP Business One";
const PAGINA = 100;

type Coleccion<T> = { value?: T[] };

type ItemSap = {
  ItemCode?: string;
  ItemName?: string;
  ItemsGroupCode?: number;
  SalesUnit?: string | null;
  SalesItem?: string;
  Valid?: string;
  Frozen?: string;
  QuantityOnStock?: number;
  ItemPrices?: { PriceList?: number; Price?: number | null }[];
};

/** Saca "B1SESSION=...; ROUTEID=..." de las cabeceras Set-Cookie del login. */
export function cookiesDeSesion(res: Response): string {
  const cookies = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0].trim())
    .filter((c) => /^(B1SESSION|ROUTEID)=/.test(c));
  if (!cookies.some((c) => c.startsWith("B1SESSION="))) {
    throw new ErrorErp(`${ERP} no devolvió la cookie de sesión B1SESSION.`);
  }
  return cookies.join("; ");
}

/** BoYesNoEnum llega como "tYES"/"tNO". */
const si = (v: unknown) => v === "tYES";
const no = (v: unknown) => v === "tNO";

export function itemAProducto(item: ItemSap, grupos: Map<number, string>, listaPrecios?: number): ProductoErp {
  const precio =
    listaPrecios === undefined ? null : (item.ItemPrices?.find((p) => p.PriceList === listaPrecios)?.Price ?? null);
  return {
    sku: texto(item.ItemCode),
    nombre: texto(item.ItemName),
    categoria: item.ItemsGroupCode === undefined ? null : (grupos.get(item.ItemsGroupCode) ?? null),
    unidad: item.SalesUnit ?? null,
    precio,
    stock: typeof item.QuantityOnStock === "number" ? item.QuantityOnStock : null,
    // Activo si es válido y no está congelado (en espera).
    activo: !no(item.Valid) && !si(item.Frozen),
  };
}

export function conectorSapB1(config: ConfigSap, secretos: SecretosSap, fetcher: Fetch = fetch): ConectorErp {
  const base = config.url;
  const listaPrecios = config.listaPrecios === undefined ? undefined : Number(config.listaPrecios);

  async function conSesion<T>(trabajo: (get: <R>(ruta: string, que: string) => Promise<R>) => Promise<T>): Promise<T> {
    const login = await pedir(
      fetcher,
      `${base}/Login`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ CompanyDB: config.baseDatos, UserName: secretos.usuario, Password: secretos.contrasena }),
      },
      ERP,
    );
    await leerJson(login, ERP, "iniciar sesión");
    const cookie = cookiesDeSesion(login);

    const get = async <R>(ruta: string, que: string) =>
      leerJson<R>(await pedir(fetcher, `${base}/${ruta}`, { headers: { Cookie: cookie, Accept: "application/json" } }, ERP), ERP, que);

    try {
      return await trabajo(get);
    } finally {
      // Cerrar sesión libera la licencia; si falla, la sesión vence sola.
      await pedir(fetcher, `${base}/Logout`, { method: "POST", headers: { Cookie: cookie } }, ERP).catch(() => undefined);
    }
  }

  /** Recorre una colección con $top/$skip hasta que venga vacía. */
  async function todas<T>(get: <R>(ruta: string, que: string) => Promise<R>, ruta: string, que: string): Promise<T[]> {
    const filas: T[] = [];
    while (filas.length < MAXIMO_ARTICULOS) {
      const separador = ruta.includes("?") ? "&" : "?";
      const pagina = await get<Coleccion<T>>(`${ruta}${separador}$top=${PAGINA}&$skip=${filas.length}`, que);
      const valores = pagina.value ?? [];
      if (valores.length === 0) break;
      filas.push(...valores);
    }
    return filas;
  }

  return {
    async probar() {
      return conSesion(async (get) => {
        await get<Coleccion<ItemSap>>("Items?$select=ItemCode&$top=1", "leer artículos");
        return `${ERP} · base ${config.baseDatos}`;
      });
    },

    async productos() {
      return conSesion(async (get) => {
        const grupos = new Map<number, string>();
        for (const g of await todas<{ Number?: number; GroupName?: string }>(
          get,
          "ItemGroups?$select=Number,GroupName&$orderby=Number",
          "leer grupos de artículos",
        )) {
          if (g.Number !== undefined && g.GroupName) grupos.set(g.Number, g.GroupName);
        }

        const campos = ["ItemCode", "ItemName", "ItemsGroupCode", "SalesUnit", "SalesItem", "Valid", "Frozen", "QuantityOnStock"];
        if (listaPrecios !== undefined) campos.push("ItemPrices");
        const items = await todas<ItemSap>(get, `Items?$select=${campos.join(",")}&$orderby=ItemCode`, "leer artículos");

        // Solo artículos de venta (SalesItem = tYES).
        return items.filter((i) => !no(i.SalesItem)).map((i) => itemAProducto(i, grupos, listaPrecios));
      });
    },
  };
}
