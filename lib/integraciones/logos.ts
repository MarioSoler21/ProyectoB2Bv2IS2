import type { ProveedorErp } from "@/lib/domain/erp";

/** Logos en public/integraciones (origen y licencias en CREDITOS.md). */
export const LOGO_ERP: Record<ProveedorErp, string> = {
  sap_b1: "/integraciones/sap-business-one.svg",
  odoo: "/integraciones/odoo.svg",
  business_central: "/integraciones/business-central.svg",
};

export const LOGO_SHEETS = "/integraciones/google-sheets.svg";

/** Fila "Se conecta con" del encabezado de Integraciones. */
export const SISTEMAS_COMPATIBLES = [
  { nombre: "SAP Business One", logo: LOGO_ERP.sap_b1 },
  { nombre: "Odoo", logo: LOGO_ERP.odoo },
  { nombre: "Dynamics 365 Business Central", logo: LOGO_ERP.business_central },
  { nombre: "Google Sheets", logo: LOGO_SHEETS },
] as const;
