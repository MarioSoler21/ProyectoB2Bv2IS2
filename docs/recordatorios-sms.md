# Recordatorios por SMS

Si **hoy era el día de pedido** de un cliente y a la hora elegida todavía
**no pidió**, le llega un SMS con el enlace de su portal:

> Hola Ferreteria Uno, hoy es tu dia de pedido con Distribuidora Sol. Haz tu pedido aqui: https://www.pedidly.app/pedidos/…/cliente

## Reglas

| Regla | Detalle | Dónde |
|-------|---------|-------|
| Le toca hoy | Tiene plantilla para este día de la semana, o pidió este mismo día de la semana en al menos 2 fechas distintas de las últimas 8 semanas | `leTocaPedirHoy` |
| No pidió | No tiene ningún pedido (no anulado) creado hoy, ni por el portal ni por su vendedor | `yaPidioHoy` |
| Hora | Desde la hora que elige la empresa (6:00 a 19:00, hora de Honduras) hasta las 19:59 | `esHoraDeEnviar` |
| Teléfono | Celular hondureño (8 dígitos que empiezan con 3, 7, 8 o 9) o número con `+`. Los fijos (2xxx) no reciben SMS | `normalizarTelefono` |
| Una vez al día | Restricción única `(tenant_id, cliente_id, fecha)`: se aparta el envío antes de mandarlo | `recordatorios_sms` |
| Cliente fuera | Admin → Clientes → Editar → "Recordatorios por SMS" apagado | `clientes.recibir_recordatorios` |
| Costo | Se quitan las tildes á í ó ú (no existen en GSM-7 y harían que el SMS cueste 2-3 mensajes). El panel muestra cuántos SMS se cobran | `aTextoSms`, `segmentosSms` |
| Tope | Máximo 300 SMS por empresa y corrida | `LIMITE_POR_EMPRESA` |

Reglas puras en `lib/domain/recordatorio.ts`, caso de uso en
`lib/aplicacion/enviar-recordatorios.ts`, adaptadores en
`lib/infra/repo-recordatorios-supabase.ts` y `lib/infra/sms-twilio.ts`.
Tests: `tests/recordatorios.test.ts`.

## Cómo corre

```
GitHub Actions (cada hora, minuto 5)            .github/workflows/recordatorios.yml
  └─ GET /api/cron/recordatorios  + Bearer CRON_SECRET
       └─ enviarRecordatorios(repo Supabase, SMS Twilio)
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
3. Probar en modo simulado: Admin → Configuración → Recordatorios por SMS →
   encender. En la siguiente hora aparecen en "Últimos recordatorios" como
   *Simulado*, sin mandar nada.
4. Crear la cuenta de Twilio, comprar un número con SMS (o un Messaging
   Service) y cargar en Vercel `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` y
   `TWILIO_FROM` (o `TWILIO_MESSAGING_SERVICE_SID`). Con la cuenta de prueba
   de Twilio solo llegan SMS a números verificados.
5. Redesplegar en Vercel para que tome las variables.

## Observabilidad

Logs JSON: `recordatorios.corrida` (duración), `recordatorios.resumen`
(enviados, fallidos, omitidos por motivo), `recordatorios.falta_migracion`.
El teléfono nunca va al log.
