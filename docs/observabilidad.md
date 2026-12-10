# Observabilidad

Los tres pilares del Módulo 8 (logs, métricas y alertas), en Pedidly.

| Pilar | Qué hay | Dónde está | Dónde se ve |
|-------|---------|-----------|-------------|
| **Logs estructurados** | Una línea JSON por evento (`hora`, `nivel`, `evento` y campos) | `lib/observabilidad/log.ts` | Vercel → proyecto → *Logs* (filtrar por `evento` o `nivel`) |
| **Métricas de servidor** | `medir()` registra `duracion_ms` y `ok` de las operaciones clave | `pedido.crear`, `portal.enviar_carrito` | Vercel → *Logs* y *Observability* (latencia y errores por función) |
| **Métricas de usuario** | Core Web Vitals reales (LCP, INP, CLS) y visitas | `<SpeedInsights />` y `<Analytics />` en `app/layout.tsx` | Vercel → *Speed Insights* y *Analytics* |
| **Alerta** | Cada 15 min se consulta `/api/health`; 3 fallos seguidos → el job falla y GitHub avisa por correo | `.github/workflows/monitor.yml` | GitHub → *Actions* → *Monitor* |

## Logs

```ts
import { log, medir } from "@/lib/observabilidad/log";

log.error("importacion.guardar", { error });   // error con mensaje, tipo y código
await medir("pedido.crear", () => crearPedido(...), { origen: "vendedor" });
```

Ejemplo de una línea:

```json
{"hora":"2026-12-10T18:04:11.210Z","nivel":"info","evento":"pedido.crear","origen":"vendedor","empresa":3,"ok":true,"duracion_ms":184}
```

**Nunca se registran datos sensibles.** Cualquier campo cuyo nombre parezca
contraseña, token, clave, cookie, correo o teléfono sale como `"[oculto]"`, y
los errores se guardan solo como mensaje, tipo y código. Lo prueba
`tests/log-estructurado.test.ts`.

Eventos que se registran hoy:

| Evento | Nivel | Cuándo |
|--------|-------|--------|
| `pedido.crear` | info / error | Un vendedor o admin crea un pedido (con duración) |
| `portal.enviar_carrito` | info / error | Un cliente envía su carrito desde el portal (con duración) |
| `importacion.guardar` | error | Falla guardar una importación masiva |
| `importacion_ia.*` | error | El microservicio no responde, rechaza el token o falla una foto |
| `despacho.accion_fallida` | error | Falla un cambio de estado en Despacho |
| `auth.oauth_*`, `registro.*`, `suscripcion.pago` | error | Fallas de login, registro o pago simulado |
| `cuenta.falta_migracion_suscripciones` | warn | Falta aplicar una migración |

## Métricas

- **Latencia de operaciones:** `duracion_ms` en los eventos medidos.
- **Tasa de errores:** contar líneas con `"nivel":"error"` por `evento`.
- **Experiencia real:** Speed Insights muestra el p75 de LCP, INP y CLS por
  página con datos de usuarios reales. Analytics muestra visitas por ruta.
  Ambos se activan una vez en el panel de Vercel (pestañas *Speed Insights* y
  *Analytics* → *Enable*).

## Alertas

- `monitor.yml` consulta `https://www.pedidly.app/api/health` cada 15 minutos.
  Si 3 intentos seguidos fallan, el run falla y GitHub manda un correo (hace
  falta tener activadas las notificaciones de Actions en GitHub → *Settings* →
  *Notifications*).
- `/api/health` devuelve `version` (commit desplegado), así se sabe qué versión
  respondió.
- Recomendado: en Vercel → *Settings* → *Notifications*, activar los avisos de
  despliegue fallido.

## Qué falta (siguiente paso)

- Trazas distribuidas entre la app y el microservicio (OpenTelemetry).
- Alertas por umbral de tasa de errores (por ejemplo, más del 5 % de errores
  en 5 minutos) con un drain de logs a un servicio como Better Stack o
  Axiom.
