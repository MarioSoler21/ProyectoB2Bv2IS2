# Evidencias de la entrega (Ingeniería de Software II)

Cada requisito del proyecto final con el enlace o el comando que lo
demuestra. Los resultados se tomaron el **10 de diciembre de 2026** sobre
`main` y el sitio en producción; cualquiera puede repetirlos.

## Producto publicado (M8)

| Requisito | Evidencia | Resultado |
|---|---|---|
| URL pública con HTTPS en dominio propio | https://www.pedidly.app | 200; `pedidly.app` redirige a `www` |
| Página de login | https://www.pedidly.app/login | 200 |
| Página privada protegida | `curl -I https://www.pedidly.app/admin` | 307 → `/login`, sin datos |
| Healthcheck JSON | https://www.pedidly.app/api/health | `200 {"status":"ok","servicio":"pedidly",…}` |
| 404 propia | https://www.pedidly.app/no-existe | 404 con `app/not-found.tsx` |
| robots y sitemap | [/robots.txt](https://www.pedidly.app/robots.txt) · [/sitemap.xml](https://www.pedidly.app/sitemap.xml) | 200 |
| Título, `lang`, viewport, descripción, Open Graph, favicon | código fuente de la portada | `lang="es"`, `og:title`, `og:image`, ícono 512×512 |

## PWA (M8)

| Requisito | Evidencia |
|---|---|
| Manifest enlazado | `<link rel="manifest" href="/manifest.webmanifest">` → 200 (`app/manifest.ts`) |
| Service worker registrado | `/sw.js` → 200; se registra en `components/registrar-service-worker.tsx` |
| Qué funciona sin internet | Solo los archivos estáticos (`/_next/static`, íconos). Las páginas y los datos siempre van a la red porque son privados de cada empresa (ver comentario en `public/sw.js`). |

## Seguridad (M8)

`curl -I https://www.pedidly.app/` devuelve 6 cabeceras de seguridad:

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Content-Security-Policy: default-src 'self'; … frame-ancestors 'none'; upgrade-insecure-requests
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), …
```

Sin secretos en el repo: `.env*` está en `.gitignore` desde el primer commit y
`git log --all --diff-filter=A -- .env .env.local` no devuelve nada.

## Calidad de código (M8)

| Métrica | Mínimo del curso | Pedidly |
|---|---|---|
| Cobertura de líneas (`npm run test:coverage`) | 60 % | **94,9 %** (ramas 89,5 %) |
| Tests unitarios | — | **125 / 125** en verde |
| SonarCloud: Quality Gate | OK | **OK** |
| Bugs / vulnerabilidades | 0 / 0 | **0 / 0** |
| Code smells | ≤ 50 | **0** |
| Duplicación | ≤ 5 % | **0,6 %** |
| Líneas analizadas | ≥ 400 | **19 659** |

Panel público:
https://sonarcloud.io/summary/new_code?id=MarioSoler21_ProyectoB2Bv2IS2

## Pipeline de CI (M8)

- Workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): lint →
  tipos → tests con cobertura → build, en cada PR y en cada push a `main`.
- Ejecuciones: https://github.com/MarioSoler21/ProyectoB2Bv2IS2/actions/workflows/ci.yml
  (las últimas 10 terminadas, en verde).
- El reporte `coverage/lcov.info` se publica como artefacto de cada ejecución.

## Flujo Git (M2)

- Pull requests: https://github.com/MarioSoler21/ProyectoB2Bv2IS2/pulls?q=is%3Apr
  (38 abiertos, 35 mergeados al 10-dic).
- 88 % de los commits siguen Conventional Commits.
- Protección de `main` (exigir PR y el check de CI):
  https://github.com/MarioSoler21/ProyectoB2Bv2IS2/settings/branches

## Arquitectura y datos (M6, M7)

- C4 nivel 1 y 2 en Mermaid: [`docs/arquitectura.md`](arquitectura.md)
- ADRs: [`docs/adr/`](adr/)
- Modelo de datos: [`docs/db-export.json`](db-export.json): 17 tablas con
  llave primaria, 38 relaciones, 31 índices, 12 tablas con datos y RLS en 16
  (exportado el 3-dic-2026).

## Observabilidad (M8)

- Logs JSON: `lib/observabilidad/log.ts` (ver [`observabilidad.md`](observabilidad.md)).
- Alerta de disponibilidad: [`monitor.yml`](../.github/workflows/monitor.yml),
  ejecuciones en https://github.com/MarioSoler21/ProyectoB2Bv2IS2/actions/workflows/monitor.yml
- Métricas de usuario: Vercel Speed Insights y Analytics.

## Uso de IA (M9)

- Bitácora: [`docs/bitacora-ia.md`](bitacora-ia.md), con los commits
  `e467aff`, `10cd9f2` y `550576b`, donde se corrigió lo que había propuesto la
  IA.
- Reglas del repositorio para el agente: [`CLAUDE.md`](../CLAUDE.md) y
  [`AGENTS.md`](../AGENTS.md).

## Acceso demo (M9)

Hay un usuario de prueba con rol de administrador en la empresa ficticia
"Ferretería Arcoíris (prueba)". Los 4 pasos de la demo están en la
[presentación](https://www.pedidly.app/presentacion.html#manual). **Las
credenciales se entregan solo en el formulario de entrega**, nunca en el
repositorio.
