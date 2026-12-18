# Pedidly

[![CI](https://github.com/MarioSoler21/ProyectoB2Bv2IS2/actions/workflows/ci.yml/badge.svg)](https://github.com/MarioSoler21/ProyectoB2Bv2IS2/actions/workflows/ci.yml)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=MarioSoler21_ProyectoB2Bv2IS2&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=MarioSoler21_ProyectoB2Bv2IS2)

SaaS de pedidos B2B para distribuidoras (ferreterías, alimentos, etc.). Reúne
en un solo lugar el catálogo con fotos, los pedidos de clientes y vendedores,
el despacho, el inventario y los reportes.

- **Sitio:** https://www.pedidly.app
- **Presentación del proyecto:** https://www.pedidly.app/presentacion.html
- **Diagrama interactivo de servicios:** https://www.pedidly.app/arquitectura.html

## Qué problema resuelve

Las distribuidoras reciben pedidos por WhatsApp, llamadas y papel. Los precios
se equivocan, el stock no cuadra y el vendedor no recuerda qué pidió cada
cliente la semana anterior. Con Pedidly:

- Cada cliente pide desde **su propio link**, sin crear cuenta, viendo el
  catálogo con fotos, con sus precios y con un pedido sugerido según el día.
- El vendedor carga pedidos solo de **su cartera**.
- Despacho mueve cada pedido por su ciclo (creado → despachado → entregado) y
  el **stock baja solo** al despachar.
- El catálogo inicial se carga desde PDF, Word, Excel o CSV: **la IA propone
  y la persona confirma** antes de guardar.

Es **multi-empresa**: cada distribuidora es un *tenant* aislado por Row Level
Security en Postgres.

## Tecnologías

| Pieza | Tecnología | Dónde corre |
|---|---|---|
| App web | Next.js 16 (App Router), React 19, Tailwind, shadcn/ui | Vercel (`pdx1`) |
| Base de datos, login y fotos | Supabase (Postgres + RLS, Auth, Storage) | Supabase (us-west-2) |
| Lectura de archivos con IA | Microservicio Node en `servicios/importacion-ia` + Google Gemini | Render (Docker) |
| WhatsApp de recordatorio | Twilio | — |
| Tareas programadas y monitor | GitHub Actions | GitHub |

## Cómo correrlo en local

Requisitos: **Node 22** y un proyecto de Supabase (puede ser uno gratis).

```bash
# 1. Dependencias
npm ci

# 2. Variables de entorno: copiar la plantilla y completar los valores
cp .env.example .env.local
#    Mínimo para arrancar: NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.
#    El resto (IA, Twilio, ERP) es opcional; sin esas variables, esas funciones
#    quedan apagadas o en modo simulado.

# 3. Base de datos: aplicar las migraciones al proyecto de Supabase
npx supabase link --project-ref <tu-proyecto>
npx supabase db push

# 4. Levantar la app
npm run dev          # http://localhost:3000
```

Para usar la importación con IA en local, levantar también el microservicio
(ver [`servicios/importacion-ia/README.md`](servicios/importacion-ia/README.md)):

```bash
npm --prefix servicios/importacion-ia ci
npm run servicio:ia    # y apuntar IMPORTACION_IA_URL a ese servicio
```

Las claves reales **nunca** van al repositorio: `.env*` está en `.gitignore` y
solo se versiona `.env.example`, sin valores.

## Tests y calidad

```bash
npm test                 # tests unitarios de la app (node:test)
npm run test:coverage    # con cobertura → coverage/lcov.info
npm run servicio:ia:test # tests del microservicio
npm run lint
npm run typecheck
```

El pipeline [`ci.yml`](.github/workflows/ci.yml) corre lint, tipos, tests con
cobertura y build en cada pull request y en cada push a `main`. El análisis de
calidad está en
[SonarCloud](https://sonarcloud.io/summary/new_code?id=MarioSoler21_ProyectoB2Bv2IS2).

## Estructura

```
app/                       Pantallas, Server Actions y rutas /api (health, cron)
lib/domain/                Reglas de negocio puras y puertos (sin Supabase ni Next)
lib/aplicacion/            Casos de uso: crear pedido, recordatorios, sincronizar ERP
lib/infra/                 Adaptadores: Supabase, repositorio en memoria, Twilio, ERP
lib/data/                  Lecturas directas para las pantallas
lib/importacion/           Lector CSV y lotes de importación
servicios/importacion-ia/  Microservicio de lectura con IA (Docker)
supabase/migrations/       Esquema, RLS y funciones de Postgres
tests/                     Tests unitarios
docs/                      Arquitectura, ADRs, modelo de datos, bitácora de IA
docs/diagramas/            PDFs de arquitectura y documentación técnica
docs/historial/            Notas y capturas del arranque del proyecto
catalogos-prueba/          Archivos de ejemplo para probar la importación
contexto/                  Memoria de trabajo: resumen, bitácora, decisiones, pendientes
local/                     Solo en tu PC (no se sube): informes, capturas, logos
```

## Documentación

- [Arquitectura (C4 nivel 1 y 2)](docs/arquitectura.md)
- ADRs: [multi-tenant con RLS](docs/adr/0001-multi-tenant-esquema-unico-rls.md) ·
  [importación donde la IA propone y la persona confirma](docs/adr/0002-importacion-csv-ia-propone-persona-confirma.md)
- [Modelo de datos exportado](docs/db-export.json)
- [Observabilidad](docs/observabilidad.md)
- [Bitácora de uso de IA](docs/bitacora-ia.md)
- [Evidencias de la entrega](docs/evidencias.md) ·
  [Reflexión final](docs/reflexion-final.md)

## Flujo de trabajo

Nada entra directo a `main`. Cada cambio se hace en una rama `feat/…` o
`fix/…` y entra por pull request con el CI en verde. Los mensajes de commit
siguen [Conventional Commits](https://www.conventionalcommits.org/es/)
(`feat(portal): …`, `fix(importacion): …`). Cuando se corrige algo que propuso
la IA, el mensaje lo dice.

## Verificación del curso

Código de verificación de Ingeniería de Software II (prueba de propiedad):
`LEARN-CAP-8FCEDD08`
