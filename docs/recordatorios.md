# Recordatorios por WhatsApp

Si **hoy era el día de pedido** de un cliente y a la hora elegida todavía
**no pidió**, le llega un WhatsApp con el enlace de su portal:

> Hola Ferretería Uno, hoy es tu día de pedido con Distribuidora Sol. Haz tu pedido aquí: https://www.pedidly.app/pedidos/…/cliente

## Reglas

| Regla | Detalle | Dónde |
|-------|---------|-------|
| Le toca hoy | Tiene plantilla para este día de la semana, o pidió este mismo día de la semana en al menos 2 fechas distintas de las últimas 8 semanas | `leTocaPedirHoy` |
| No pidió | No tiene ningún pedido (no anulado) creado hoy, ni por el portal ni por su vendedor | `yaPidioHoy` |
| Hora | Desde la hora que elige la empresa (6:00 a 19:00, hora de Honduras) hasta las 19:59 | `esHoraDeEnviar` |
| Teléfono | Celular hondureño (8 dígitos que empiezan con 3, 7, 8 o 9) o número con `+`. Los fijos (2xxx) no tienen WhatsApp | `normalizarTelefono` |
| Una vez al día | Restricción única `(tenant_id, cliente_id, fecha)`: se aparta el envío antes de mandarlo | `recordatorios_sms` |
| Cliente fuera | Admin → Clientes → Editar → "Recordatorios por WhatsApp" apagado | `clientes.recibir_recordatorios` |
| Canal | WhatsApp por defecto. Con `RECORDATORIOS_CANAL=sms` sale por SMS: ahí se quitan las tildes á í ó ú (no existen en GSM-7) y el panel muestra cuántos SMS se cobran | `canalDesdeEntorno`, `aTextoSms`, `segmentosSms` |
| Tope | Máximo 300 mensajes por empresa y corrida | `LIMITE_POR_EMPRESA` |

Reglas puras en `lib/domain/recordatorio.ts`, caso de uso en
`lib/aplicacion/enviar-recordatorios.ts`, adaptadores en
`lib/infra/repo-recordatorios-supabase.ts` y `lib/infra/mensajeria-twilio.ts`.
Tests: `tests/recordatorios.test.ts`.

## Cómo corre

```
GitHub Actions (cada hora, minuto 5)            .github/workflows/recordatorios.yml
  └─ GET /api/cron/recordatorios  + Bearer CRON_SECRET
       └─ enviarRecordatorios(repo Supabase, WhatsApp por Twilio)
            ├─ empresas con recordatorios encendidos y ya en su hora
            ├─ clientes → decidir (le toca, no pidió, teléfono, no avisado)
            ├─ reservar fila en recordatorios_sms (si ya existe, no manda)
            └─ Twilio → estado enviado / fallido (o simulado sin credenciales)
```

Se usa GitHub Actions y no Vercel Cron porque en el plan Hobby de Vercel el
cron corre como máximo una vez al día, y cada empresa elige su hora.

## Puesta en marcha

1. Aplicar la migración `supabase/migrations/20261211100001_recordatorios_sms.sql`
   en Supabase (SQL Editor). Sin ella la app funciona igual y Configuración
   avisa que falta.
2. Crear `CRON_SECRET` (16+ caracteres al azar) en **Vercel** (Environment
   Variables) y el mismo valor en **GitHub** → Settings → Secrets and
   variables → Actions.
3. Probar en modo simulado: Admin → Configuración → Recordatorios por
   WhatsApp → encender. En la siguiente hora aparecen en "Últimos
   recordatorios" como *Simulado*, sin mandar nada.
4. Cuenta de Twilio → Messaging → Try it out → **Send a WhatsApp message**
   (sandbox). Desde cada celular que vaya a recibir, mandar por WhatsApp el
   código `join <palabras>` al +1 415 523 8886. Cargar en Vercel (y en
   `.env.local` para probar en local) `TWILIO_ACCOUNT_SID`,
   `TWILIO_AUTH_TOKEN` y `TWILIO_FROM=+14155238886`.
5. Redesplegar en Vercel para que tome las variables.
6. Admin → Configuración → **Probar el WhatsApp**: escribir el celular y
   "Enviar prueba". Llega el mensaje con un enlace de ejemplo; no queda en el
   historial de envíos.

### Límites de WhatsApp

- **Sandbox:** solo reciben los números que se unieron con `join`, y la unión
  vence a los 3 días sin mensajes. Sirve para la demo, no para clientes.
- **Producción:** hace falta un remitente de WhatsApp Business aprobado por
  Meta (Twilio → Senders). Fuera de la ventana de 24 h desde el último mensaje
  del cliente, WhatsApp solo deja mandar **plantillas aprobadas**: el
  recordatorio tendrá que registrarse como plantilla (Content API,
  `ContentSid`) antes de usarlo con clientes reales.
- **Plantilla en la app:** con `TWILIO_CONTENT_SID=HX…` el recordatorio sale
  como plantilla (`ContentSid` + `ContentVariables`) en vez de texto libre.
  Crearla en Twilio → Content Template Builder, categoría *Utility*, con el
  cuerpo `Hola {{1}}, hoy es tu día de pedido con {{2}}. Haz tu pedido aquí: {{3}}`
  ({{1}} negocio, {{2}} empresa, {{3}} enlace) y mandarla a aprobar por
  WhatsApp. Con plantilla, el mensaje del panel no se usa: manda la plantilla.
- Para volver a SMS: `RECORDATORIOS_CANAL=sms` y un número de Twilio con SMS.

## Observabilidad

Logs JSON: `recordatorios.corrida` (duración), `recordatorios.resumen`
(enviados, fallidos, omitidos por motivo), `recordatorios.falta_migracion`.
El teléfono nunca va al log.
