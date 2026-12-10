/**
 * CAPA: Adaptador. Arma el conector de cada ERP a partir de la conexión
 * guardada: valida la configuración y descifra las credenciales (atadas al
 * tenant). Lo único que ve secretos en claro, y solo en memoria.
 */

import type { ConectorErp, ConexionGuardada } from "@/lib/aplicacion/sincronizar-erp";
import type { ProveedorErp } from "@/lib/domain/erp";
import { ESQUEMAS_ERP } from "@/lib/validation/erp";
import { contextoTenant, descifrar } from "../cifrado";
import { conectorBusinessCentral } from "./business-central";
import { type Fetch } from "./http";
import { conectorOdoo } from "./odoo";
import { conectorSapB1 } from "./sap-b1";

/** Conector a partir de datos ya validados (en claro). */
export function crearConector(
  proveedor: ProveedorErp,
  config: Record<string, unknown>,
  secretos: Record<string, unknown>,
  fetcher: Fetch = fetch,
): ConectorErp {
  switch (proveedor) {
    case "sap_b1":
      return conectorSapB1(ESQUEMAS_ERP.sap_b1.config.parse(config), ESQUEMAS_ERP.sap_b1.secretos.parse(secretos), fetcher);
    case "odoo":
      return conectorOdoo(ESQUEMAS_ERP.odoo.config.parse(config), ESQUEMAS_ERP.odoo.secretos.parse(secretos), fetcher);
    case "business_central":
      return conectorBusinessCentral(
        ESQUEMAS_ERP.business_central.config.parse(config),
        ESQUEMAS_ERP.business_central.secretos.parse(secretos),
        fetcher,
      );
  }
}

/** Descifra las credenciales de la conexión guardada y arma su conector. */
export function abrirConexion(conexion: ConexionGuardada, fetcher: Fetch = fetch): ConectorErp {
  const secretos = JSON.parse(descifrar(conexion.credenciales, contextoTenant(conexion.tenantId))) as Record<string, unknown>;
  return crearConector(conexion.proveedor, conexion.config, secretos, fetcher);
}
