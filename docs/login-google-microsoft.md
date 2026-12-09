# Entrar con Google o Microsoft

La app usa Supabase Auth con OAuth (PKCE). El código ya está listo
(`app/auth/oauth`, `app/auth/callback`, `lib/auth/oauth.ts`). Lo que falta
se configura una sola vez en tres paneles.

## Cómo funciona

1. El botón "Continuar con Google" abre `/auth/oauth?proveedor=google`.
2. Supabase manda a Google; Google vuelve a Supabase y Supabase a
   `/auth/callback`, que crea la sesión.
3. Si el correo ya tenía cuenta en Pedidly, Supabase vincula la cuenta de
   Google a ese usuario (mismo correo verificado) y la persona entra a su
   empresa con su rol.
4. Si es alguien nuevo, va a `/registro`, escribe el nombre de su empresa y
   sigue al pago (simulado) y a la carga inicial.

## 1. Supabase: URLs permitidas

Authentication → URL Configuration:

- **Site URL:** `https://proyecto-b2-bv2-is-2.vercel.app`
- **Redirect URLs:** agregar
  - `http://localhost:3000/auth/callback`
  - `https://proyecto-b2-bv2-is-2.vercel.app/auth/callback`

La URL de vuelta que piden Google y Microsoft es la de Supabase:
`https://<id-del-proyecto>.supabase.co/auth/v1/callback`
(se copia del panel del proveedor en Supabase).

## 2. Google

1. https://console.cloud.google.com → crear (o elegir) un proyecto.
2. "Google Auth Platform" → Branding: nombre de la app "Pedidly", correo de
   soporte. Audience: **External**; mientras esté en modo prueba solo entran
   los correos agregados como "Test users" (agregar los de la presentación).
3. Clients → Create client → **Web application**.
   - Authorized JavaScript origins: `http://localhost:3000` y la URL de Vercel.
   - Authorized redirect URIs: `https://<id-del-proyecto>.supabase.co/auth/v1/callback`.
4. Copiar Client ID y Client secret.
5. Supabase → Authentication → Sign In / Providers → **Google** → activar,
   pegar ID y secret, guardar.

## 3. Microsoft

1. https://portal.azure.com → **Microsoft Entra ID** → App registrations →
   New registration.
   - Supported account types: **cuentas de cualquier organización y cuentas
     personales de Microsoft** (así entra Outlook/Hotmail y cuentas de la U).
   - Redirect URI (Web): `https://<id-del-proyecto>.supabase.co/auth/v1/callback`.
2. Certificates & secrets → New client secret → copiar el **Value** (no el ID).
3. Copiar el "Application (client) ID" de Overview.
4. Supabase → Providers → **Azure** → activar, pegar client ID y secret.
   Azure Tenant URL: dejar vacío (o `https://login.microsoftonline.com/common`).

## 4. Vercel

Variables de entorno de producción:

- `PAGO_SIMULADO_ENABLED=true` (el pago es de mentira, sin esto en
  producción no deja pagar).
- `NEXT_PUBLIC_OAUTH_PROVEEDORES=google,microsoft` (opcional; es el valor por
  defecto). Si un proveedor no está configurado todavía, sacarlo de la lista
  para que no aparezca el botón.

## Probar

- Correo nuevo con Google → `/registro` pide la empresa → `/suscripcion`
  (pago simulado) → `/bienvenida`.
- Correo de un usuario que ya existe (creado por el admin) con Google → entra
  directo a su panel con su rol.
- Cancelar en la pantalla de Google → vuelve al login con el aviso
  "Cancelaste el inicio de sesión".
