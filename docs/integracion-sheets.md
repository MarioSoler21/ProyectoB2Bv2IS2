# Integración con Google Sheets (catálogo e inventario)

Para distribuidoras que llevan productos, precios y existencias en una hoja
de Google en vez de un ERP.

## Cómo funciona

```
Hoja de Google ──(Apps Script, cada 5 min si hubo cambios / cada hora)──▶ POST /api/integraciones/sheets ──▶ productos + inventario
```

- **La hoja empuja; Pedidly solo recibe.** Pedidly nunca lee ni modifica la
  hoja. La hoja puede seguir siendo privada: el script corre con la cuenta
  del dueño.
- El script lo da Pedidly listo para pegar (Admin → Integraciones → Google
  Sheets), con la URL y el token de la empresa.
- Mismas reglas que un ERP (`sincronizar_productos_erp`): alta o
  actualización por código, existencias como ajuste en el historial, los
  productos que ya no vienen no se borran, precio vacío = se conserva el de
  Pedidly. Costo, stock mínimo y foto no se tocan.

## Formato de la hoja

Primera fila con encabezados (sin importar tildes, mayúsculas ni orden):

| Columna | Obligatoria | Otros nombres aceptados |
|---|---|---|
| Código | Sí | SKU, Cod, Referencia, Item |
| Nombre | Sí | Producto, Descripción, Artículo |
| Categoría | No | Familia, Línea, Grupo |
| Unidad | No | UM, Presentación (UN, CAJA, LB, KG…) |
| Precio | No | Precio venta, PVP |
| Existencias | No | Stock, Inventario, Cantidad, Disponible |
| Activo | No | Estado. Vacío = activo; "No", "Inactivo", FALSO, 0 = inactivo |

Máximo 10.000 filas y 5 MB por envío.

## Seguridad

- Token por empresa (`pds_…`, 32 bytes al azar). En la base se guarda su
  hash sha256 (para validar) y una copia cifrada con AES-256-GCM atada al
  tenant (para volver a mostrar el script). Tabla `sheets_conexiones` sin
  acceso para anon/authenticated.
- "Generar token nuevo" invalida el anterior al instante. "Desconectar"
  borra la conexión.
- El endpoint no usa sesión: el token identifica a la empresa. Respuestas:
  200 con el resumen, 401 token inválido, 413 demasiado grande, 422 hoja con
  errores (no se cambió nada).

## Puesta en marcha

1. Aplicar `supabase/migrations/20261214100001_integracion_sheets.sql`.
2. Requiere `ERP_CREDENCIALES_CLAVE` (la misma de los ERP).
3. La URL del script sale de `NEXT_PUBLIC_SITE_URL` (Google no llega a
   localhost: para probar, usar producción o un túnel).
