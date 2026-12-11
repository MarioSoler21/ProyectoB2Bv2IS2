/**
 * CAPA: Adaptador. Odoo (product.product), con dos formas de acceso según la
 * documentación y el código fuente oficiales de Odoo:
 *  - "json2" (Odoo 19+): POST {url}/json/2/<modelo>/<método> con
 *    `Authorization: bearer <api key>` y la cabecera X-Odoo-Database;
 *    argumentos por nombre. Es la API que reemplaza a XML-RPC/JSON-RPC.
 *  - "jsonrpc" (Odoo 17/18; en Odoo se retira en la versión 22 y en Odoo
 *    Online 21.1): POST {url}/jsonrpc con params {service, method, args};
 *    common.authenticate(db, login, clave, {}) devuelve el uid y
 *    object.execute_kw(db, uid, clave, modelo, método, args, kwargs) llama
 *    al modelo. La API key reemplaza a la contraseña.
 * En Odoo Online la API externa solo está disponible en el plan Custom.
 *
 * Campos (product.product, Odoo 17/18): default_code, name, list_price,
 * qty_available (módulo stock), uom_id, categ_id, active, sale_ok, type.
 */

import type { ConectorErp } from "@/lib/aplicacion/sincronizar-erp";
import type { ProductoErp } from "@/lib/domain/erp";
import type { ConfigOdoo, SecretosOdoo } from "@/lib/validation/erp";
import { ErrorErp, MAXIMO_ARTICULOS, leerJson, pedir, texto, type Fetch } from "./http";

const ERP = "Odoo";
const PAGINA = 500;
const MODELO = "product.product";

const CAMPOS = ["default_code", "name", "list_price", "qty_available", "uom_id", "categ_id", "active"];
/** Vendibles, sin servicios ni combos; activos e inactivos (para desactivarlos en Pedidly). */
const DOMINIO = [
  ["sale_ok", "=", true],
  ["type", "not in", ["service", "combo"]],
  ["active", "in", [true, false]],
];

type ProductoOdoo = {
  default_code?: string | false;
  name?: string;
  list_price?: number;
  qty_available?: number;
  uom_id?: [number, string] | false;
  categ_id?: [number, string] | false;
  active?: boolean;
};

/** Many2one llega como [id, "nombre"]; la categoría trae la ruta "Todo / Bebidas". */
const nombreRelacion = (v: [number, string] | false | undefined) => (Array.isArray(v) ? v[1] : null);
const ultimoTramo = (ruta: string | null) => (ruta ? (ruta.split(" / ").pop() ?? ruta) : null);

export function productoOdoo(p: ProductoOdoo): ProductoErp {
  return {
    sku: texto(p.default_code === false ? "" : p.default_code),
    nombre: texto(p.name),
    categoria: ultimoTramo(nombreRelacion(p.categ_id)),
    unidad: nombreRelacion(p.uom_id),
    precio: typeof p.list_price === "number" ? p.list_price : null,
    stock: typeof p.qty_available === "number" ? p.qty_available : null,
    activo: p.active !== false,
  };
}

type RespuestaRpc<T> = { result?: T; error?: { message?: string; data?: { message?: string } } };

export function conectorOdoo(config: ConfigOdoo, secretos: SecretosOdoo, fetcher: Fetch = fetch): ConectorErp {
  const base = config.url;

  // --- JSON-2 ---------------------------------------------------------------
  async function json2<T>(metodo: string, cuerpo: Record<string, unknown>, que: string): Promise<T> {
    const res = await pedir(
      fetcher,
      `${base}/json/2/${MODELO}/${metodo}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `bearer ${secretos.apiKey}`,
          "X-Odoo-Database": config.baseDatos,
        },
        body: JSON.stringify(cuerpo),
      },
      ERP,
    );
    return leerJson<T>(res, ERP, que);
  }

  // --- JSON-RPC (externo clásico) ------------------------------------------
  let id = 0;
  async function rpc<T>(service: string, method: string, args: unknown[], que: string): Promise<T> {
    const res = await pedir(
      fetcher,
      `${base}/jsonrpc`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args }, id: ++id }),
      },
      ERP,
    );
    const r = await leerJson<RespuestaRpc<T>>(res, ERP, que);
    if (r.error) {
      throw new ErrorErp(`${ERP} rechazó la consulta al ${que}: ${(r.error.data?.message ?? r.error.message ?? "error").slice(0, 200)}`);
    }
    return r.result as T;
  }

  let uid: number | null = null;
  async function autenticar(): Promise<number> {
    if (uid !== null) return uid;
    if (!config.usuario) throw new ErrorErp("Para JSON-RPC falta el usuario (login) de Odoo.");
    const r = await rpc<number | false>("common", "authenticate", [config.baseDatos, config.usuario, secretos.apiKey, {}], "iniciar sesión");
    if (!r) throw new ErrorErp(`${ERP} rechazó el usuario o la API key (base ${config.baseDatos}).`);
    uid = r;
    return r;
  }

  async function buscar(offset: number, limit: number, campos = CAMPOS): Promise<ProductoOdoo[]> {
    const kwargs = { fields: campos, offset, limit, order: "id asc" };
    if (config.api === "json2") {
      return json2<ProductoOdoo[]>("search_read", { domain: DOMINIO, ...kwargs }, "leer productos");
    }
    const usuario = await autenticar();
    return rpc<ProductoOdoo[]>(
      "object",
      "execute_kw",
      [config.baseDatos, usuario, secretos.apiKey, MODELO, "search_read", [DOMINIO], kwargs],
      "leer productos",
    );
  }

  return {
    async probar() {
      await buscar(0, 1, ["name"]);
      return `${ERP} · base ${config.baseDatos} (${config.api === "json2" ? "JSON-2" : "JSON-RPC"})`;
    },

    async productos() {
      const filas: ProductoOdoo[] = [];
      while (filas.length < MAXIMO_ARTICULOS) {
        const pagina = await buscar(filas.length, PAGINA);
        if (!Array.isArray(pagina)) throw new ErrorErp(`${ERP} devolvió una respuesta inesperada al leer productos.`);
        filas.push(...pagina);
        if (pagina.length < PAGINA) break;
      }
      return filas.map(productoOdoo);
    },
  };
}
