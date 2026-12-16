# WhatsApp

En Honduras casi nadie lee SMS: el canal de los clientes es WhatsApp. Pedidly
no compite con WhatsApp, lo usa para llevar al cliente al portal y avisarle de
su pedido.

## Qué hace

| Dónde | Qué | Cómo sale |
|---|---|---|
| Admin → Clientes, botón verde junto a "Copiar link" | Manda al cliente el link de su portal | wa.me: abre el WhatsApp de quien lo toca con el mensaje listo |
| Mis clientes, después de crear un pedido | Botón "Enviar por WhatsApp" con el número de pedido, productos y total | wa.me |
| Admin → Configuración → Mensajes a tus clientes | Recordatorio "hoy es tu día de pedido" por **SMS o WhatsApp** | Automático (Twilio), cada hora |
| Admin → Configuración → "Confirmar cada pedido por WhatsApp" | Al crearse un pedido (portal o vendedor), el cliente recibe la confirmación | Automático (Twilio), después de responder (`after()`) |

Los botones wa.me funcionan ya, sin cuenta ni costo. Si el cliente no tiene
celular válido (vacío o fijo que empieza con 2), WhatsApp se abre para elegir
el contacto.

## Envío automático (Twilio)

Sin `TWILIO_WHATSAPP_FROM` todo queda como **simulado**: se registra y no sale
ningún mensaje. Para activarlo:

1. En Twilio, registrar un remitente de WhatsApp (WhatsApp Business, con el
   negocio verificado por Meta). Para probar sirve el sandbox de Twilio.
2. Crear en Twilio (Content Template Builder) y mandar a aprobar dos
   plantillas:
   - Recordatorio: variables `{{1}}` negocio, `{{2}}` empresa, `{{3}}` enlace.
   - Confirmación: `{{1}}` negocio, `{{2}}` número de pedido, `{{3}}` total,
     `{{4}}` enlace.
3. Cargar en Vercel `TWILIO_WHATSAPP_FROM` (+…), y los ContentSid en
   `TWILIO_WA_PLANTILLA_RECORDATORIO` y `TWILIO_WA_PLANTILLA_CONFIRMACION`.
   `TWILIO_ACCOUNT_SID` y `TWILIO_AUTH_TOKEN` son los mismos del SMS.

Sin plantilla se manda texto libre, que Meta solo entrega si el cliente le
escribió a ese número en las últimas 24 horas.

## Datos

- `tenants.recordatorios_canal` (`sms` | `whatsapp`) y
  `tenants.whatsapp_confirmacion_activo`.
- `recordatorios_sms.canal`: por dónde salió cada recordatorio.
- `confirmaciones_whatsapp`: una por pedido (única por `tenant_id, pedido_id`),
  con estado `enviado` / `simulado` / `fallido`.

Migración: `supabase/migrations/20261216100001_whatsapp.sql`. Hasta aplicarla,
la configuración muestra "falta aplicar la migración" y los recordatorios no
salen.

## Código

- Dominio: `lib/domain/whatsapp.ts` (mensajes y enlaces wa.me).
- Casos de uso: `lib/aplicacion/confirmar-pedido-whatsapp.ts` y
  `lib/aplicacion/enviar-recordatorios.ts` (elige SMS o WhatsApp por empresa).
- Adaptador: `lib/infra/sms-twilio.ts` (mismo cliente HTTP, `whatsapp:` delante).
- Tests: `tests/whatsapp.test.ts`.
