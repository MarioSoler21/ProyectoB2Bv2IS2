# Integración con ERP (solo lectura)

Cada empresa (tenant) puede conectar **su propio** ERP desde **Admin → Integraciones** y Pedidly trae de ahí:

1. El **catálogo de productos** (lo que se ve en la cartelera y en los pedidos).
2. Las **existencias** de inventario.

Es solo lectura: el ERP manda y Pedidly nunca escribe en él.

| ERP | API que usa Pedidly | Autenticación |
|---|---|---|
| SAP Business One | Service Layer (OData v4, `/b1s/v2`) | Usuario y contraseña de SAP B1 (sesión `B1SESSION`) |
| Odoo 19+ | JSON-2 (`/json/2/product.product/search_read`) | API key (`Authorization: bearer`) + base de datos |
| Odoo 17 / 18 | JSON-RPC externo (`/jsonrpc`, `execute_kw`) | Login + API key |
| Microsoft Dynamics 365 Business Central | API v2.0 (`/companies({id})/items`) | OAuth 2.0 client credentials (Microsoft Entra ID) |

## Cómo funciona

```
Admin → Integraciones ──(probar y guardar)──► erp_conexiones (credenciales cifradas)
                                                     │
GitHub Actions (cada hora, min 35) ─► /api/cron/erp ─┤
Botón "Sincronizar ahora" ───────────────────────────┘
        │
        ▼
  conector del ERP (lib/infra/erp/*) ─► normalizarProductos (lib/domain/erp.ts)
        │
        ▼
  sincronizar_productos_erp (SQL, lotes de 500, una transacción por lote)
    • alta o actualización por SKU (código del artículo en el ERP)
    • categoría por nombre (se crea si no existe)
    • stock = existencias del ERP, con un "ajuste" en movimientos_inventario
```

- **Arquitectura hexagonal**, igual que el resto: dominio puro (`lib/domain/erp.ts`), caso de uso con puertos (`lib/aplicacion/sincronizar-erp.ts`), un adaptador por ERP (`lib/infra/erp/`) y el repositorio Supabase (`lib/infra/repo-erp-supabase.ts`).
- **Qué se actualiza**: nombre, categoría, unidad, precio (si el ERP lo da), activo y existencias. **Qué no**: costo, stock mínimo y foto, que siguen siendo de Pedidly.
- **Productos que desaparecen del ERP**: no se borran, porque pueden tener pedidos. Si en el ERP se desactivan, en Pedidly quedan inactivos.
- **Existencias**: el ERP manda. Cada sincronización deja el stock igual al del ERP, y cada cambio queda en el historial como "ajuste" con el motivo "Sincronización con …". Los despachos que Pedidly descuenta entre dos sincronizaciones se reemplazan por el número del ERP. Las existencias negativas del ERP se guardan como 0.
- **Qué se trae**: solo artículos de venta. En SAP, `SalesItem = tYES`. En Odoo, `sale_ok`, sin servicios ni combos. En Business Central, sin `type = Service`.
- **Errores**: si el ERP falla o devuelve un catálogo vacío, no se toca nada y el error queda visible en la pantalla de Integraciones.
- **Unidades**: los códigos del ERP (UN, CJ, KG, LB, LT, DZ, Units, PCS…) se traducen a las unidades de Pedidly. Si un código no se reconoce, queda como "unidad".

## Seguridad de las credenciales

- **Cifrado de los secretos**: los secretos (contraseña, API key, client secret, etc.) se cifran con **AES-256-GCM** antes de guardarse. La clave está en la variable de entorno `ERP_CREDENCIALES_CLAVE` del servidor, no en la base de datos.
- **Aislamiento por empresa**: cada texto cifrado lleva el `tenant_id` como dato autenticado. Si alguien copia las credenciales de una empresa a otra, no se descifran.
- **Acceso a la tabla**: `erp_conexiones` tiene RLS forzado, ninguna política y `revoke all` para `anon` y `authenticated`. Solo el servidor, con `service_role`, la lee.
- **Exposición**: las credenciales nunca vuelven al navegador ni a los logs. Para cambiar la configuración sin cambiar las credenciales se dejan los campos secretos vacíos.
- **Prueba antes de guardar**: antes de guardar se prueba la conexión. Las credenciales que no funcionan no se guardan.
- **Direcciones permitidas**: solo se aceptan direcciones `https` públicas. No se aceptan localhost, IP privadas, `.local` ni `.internal`. No se siguen redirecciones, y en Business Central solo se siguen enlaces de paginado del propio API de Microsoft.
- **Desconectar** borra la fila con sus credenciales. Los productos ya traídos se conservan.

## Variables de entorno

| Variable | Dónde | Para qué |
|---|---|---|
| `ERP_CREDENCIALES_CLAVE` (**nueva**) | Vercel (Production y Preview) | Clave AES de 32 bytes en base64. Generarla con `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. **No cambiarla después**: las credenciales guardadas dejarían de descifrarse y cada empresa tendría que volver a ingresarlas. |
| `CRON_SECRET` (ya existía) | Vercel y GitHub → Secrets → Actions | La usa `.github/workflows/erp.yml` para llamar a `/api/cron/erp`. |

## Qué pedirle a cada cliente

### SAP Business One

- **Dirección del Service Layer**, por ejemplo `https://sap.empresa.com:50000/b1s/v2`.
  - Tiene que ser accesible desde internet, porque Pedidly corre en Vercel.
  - Tiene que tener un **certificado TLS válido**. El certificado autofirmado que trae por defecto el Service Layer no sirve; hace falta un certificado real o un proxy inverso con uno.
- **Base de datos de la compañía** (`CompanyDB`).
- **Usuario y contraseña** de SAP Business One. Recomendado: un usuario dedicado, con licencia que permita usar el Service Layer y con acceso de lectura a artículos.
- *(Opcional)* **Número de la lista de precios** de la que se toma el precio. Si se deja vacío, no se traen precios.

### Odoo

- **Dirección**, por ejemplo `https://empresa.odoo.com`.
- **Nombre de la base de datos**.
- **Versión**:
  - Odoo 19 o superior usa JSON-2. Odoo anunció que XML-RPC y JSON-RPC se retiran en Odoo 22 y en Odoo Online 21.1.
  - Odoo 17 y 18 usan JSON-RPC, y para eso también hace falta el **usuario (login)**.
- **API key** del usuario. Se crea en Preferencias → Seguridad de la cuenta → Nueva API key. El usuario debe poder leer productos e inventario.
- En **Odoo Online**, la API externa solo está disponible en el plan **Custom**. Con los planes One App Free o Standard no se puede conectar.

### Microsoft Dynamics 365 Business Central (online)

El cliente (o su partner) debe:

1. Registrar una aplicación en **Microsoft Entra ID**.
2. Darle el permiso de aplicación **Dynamics 365 Business Central → API.ReadWrite.All** y dar el consentimiento. Microsoft no ofrece un permiso de solo lectura para la API; Pedidly solo hace lecturas (`GET`).
3. Crear un secreto de cliente.
4. En Business Central, en la página **Microsoft Entra Applications**, agregar la aplicación con su Client ID, ponerla en estado *Enabled* y asignarle conjuntos de permisos con lectura de artículos e inventario. Business Central no permite asignar SUPER a aplicaciones.

Y pasarte:

- **Tenant**: el dominio (`empresa.com`) o el ID del tenant de Microsoft Entra.
- **Entorno**, por ejemplo `production`.
- **Compañía**: nombre o ID. Opcional si el entorno tiene una sola.
- **Client ID** y **client secret** de la aplicación. El secreto vence; cuando el cliente lo renueve, hay que actualizarlo en Integraciones.

## Límites conocidos

- **Frecuencia**: la sincronización automática corre cada hora. Para traer cambios antes está el botón "Sincronizar ahora".
- **Tiempo por corrida**: el límite es de 60 s. Si hay muchas empresas, las que no alcanzan van primero en la siguiente corrida. Cada empresa admite hasta 50 000 artículos por sincronización.
- **Existencias**: son el total de todas las bodegas o almacenes que informa el ERP. No se filtra por bodega:
  - SAP: `QuantityOnStock`.
  - Odoo: `qty_available`.
  - Business Central: `inventory`.
- **Business Central**: el API tiene un límite de 6000 pedidos por usuario cada 5 minutos. Ante un 429, Pedidly reintenta con espera.

## Fuentes oficiales consultadas

- SAP: [Service Layer API Reference](https://help.sap.com/doc/056f69366b5345a386bb8149f1700c19/10.0/en-US/Service%20Layer%20API%20Reference.html) (Login/Logout, cookies, opciones de consulta); objetos [Items](https://help.sap.com/doc/089315d8d0f8475a9fc84fb919b501a3/10.0/en-US/SDKHelp/SAPbobsCOM~Items_members.html), [Items_Prices](https://help.sap.com/doc/089315d8d0f8475a9fc84fb919b501a3/10.0/en-US/SDKHelp/SAPbobsCOM~Items_Prices_members.html) e [ItemGroups](https://help.sap.com/doc/089315d8d0f8475a9fc84fb919b501a3/10.0/en-US/SDKHelp/SAPbobsCOM~ItemGroups_members.html).
- Odoo: [External JSON-2 API (19.0)](https://www.odoo.com/documentation/19.0/developer/reference/external_api.html), [External RPC API (19.0)](https://www.odoo.com/documentation/19.0/developer/reference/external_rpc_api.html), [External API (18.0)](https://www.odoo.com/documentation/18.0/developer/reference/external_api.html); campos en el código fuente oficial (`addons/product`, `addons/stock`, `odoo/addons/base/controllers/rpc.py`).
- Microsoft: [item (API v2.0)](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/resources/dynamics_item), [endpoints](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/endpoints-apis-for-dynamics), [S2S authentication](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/administration/automation-apis-using-s2s-authentication), [server-driven paging](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/webservices/server-driven-paging-in-odata-web-services), [límites](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/administration/operational-limits-online).

**Pendiente de verificación**: en las páginas oficiales de SAP que se pudieron leer no aparece escrito el nombre JSON `ItemPrices` del Service Layer. Lo que sí está documentado es el objeto `Items_Prices` del DI API, con los campos `PriceList` y `Price`. Por eso Pedidly solo pide precios a SAP si se indica una lista de precios. Si con algún cliente falla, la sincronización sin lista de precios sigue funcionando.
