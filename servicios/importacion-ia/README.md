# Microservicio `importacion-ia`

Lee los archivos que sube una empresa al darse de alta (catálogo, clientes,
equipo) en el formato que los tenga —PDF, Word, Excel o CSV— y devuelve un
CSV con las columnas de la plantilla de Pedidly. Usa Google Gemini.

Es un **servicio aparte de la app**: su propio `package.json`, su propio
proceso, su propio despliegue (Dockerfile) y su propia configuración. La app
(Next.js) le habla solo por HTTP.

```
 Navegador ──► App Next.js ──HTTP──► importacion-ia ──► Google Gemini
               (Supabase)   Bearer    (este servicio)
                            token
```

## Por qué es un microservicio

| Característica | Cómo se cumple acá |
|---|---|
| Responsabilidad única | Solo lee archivos con IA. No guarda nada ni conoce la base de datos. |
| Despliegue independiente | Se levanta solo (`npm start` o Docker). Si se cae, el resto de la app sigue andando y la carga por plantilla CSV sigue funcionando. |
| Comunicación por red | API HTTP con contrato JSON (ver abajo). |
| Datos y secretos propios | La clave de Gemini **solo** vive acá; la app ya no la tiene. |
| Tecnología propia | Node puro, sin Next ni React. Podría reescribirse en otro lenguaje sin tocar la app. |
| Seguridad entre servicios | Token compartido en `Authorization: Bearer`, comparado en tiempo constante. |

## API

`GET /salud` → `200 {"ok":true,"servicio":"importacion-ia","modeloConfigurado":true}`

`POST /v1/lecturas` (multipart/form-data, requiere `Authorization: Bearer <token>`)

| Campo | Valor |
|---|---|
| `tipo` | `auto` (lo usa la app), `productos`, `clientes` o `usuarios` |
| `archivo` | `.pdf`, `.docx`, `.xlsx`, `.csv`, `.txt` (máx. 10 MB) |

Respuestas:

- `200 {"ok":true,"csv":"...","avisos":["..."],"total":29}` con un tipo fijo.
- `200 {"ok":true,"cargas":[{"tipo":"productos","csv":"...","total":29}],"avisos":[]}`
  con `tipo=auto`: el modelo decide si cada parte del archivo es catálogo,
  clientes o equipo (un Excel puede traer los tres en hojas distintas) y
  devuelve un CSV por tipo, en orden equipo → catálogo → clientes.
- `4xx/5xx {"ok":false,"error":"mensaje para la persona"}` — 401 sin token,
  400 tipo inválido, 413 muy pesado, 415 formato no soportado, 422 no se pudo
  leer, 429 límite de la IA, 503 IA ocupada o sin configurar.

## Clean code: capas (arquitectura hexagonal)

Las dependencias apuntan siempre hacia adentro: el dominio no conoce a nadie.

```
src/
  dominio/        Reglas puras. Sin SDK, sin red, sin archivos.
    contrato.ts       columnas por tipo de carga (contrato con la app)
    instrucciones.ts  qué se le pide al modelo
    filas.ts          normalizar zona, SKU desde nombre, armar el CSV
    errores.ts        fallas con código, mensaje y status HTTP
  aplicacion/
    puertos.ts        interfaces ModeloIA y ConversorArchivos
    leer-archivo.ts   caso de uso (recibe los puertos por parámetro)
  infra/          Adaptadores: implementan los puertos.
    modelo-gemini.ts      ModeloIA con Google Gemini (único que conoce el SDK)
    conversor-archivos.ts ConversorArchivos con exceljs y mammoth
  http/
    api.ts            HTTP ⇄ caso de uso (Request/Response estándar)
  main.ts         Composition root: lee el .env y conecta todo
test/             Tests con dobles en memoria: sin Gemini ni red
```

Principios que se ven en el código:

- **Inyección de dependencias / inversión de dependencias (la D de SOLID):**
  `leerArchivo({ conversor, modelo }, ...)` recibe interfaces, no Gemini. En
  los tests se le pasa un modelo falso.
- **Abierto/cerrado (la O):** cambiar de Gemini a otro proveedor es escribir
  otro adaptador de `ModeloIA`; el caso de uso no se toca.
- **Responsabilidad única (la S):** cada archivo hace una cosa (convertir,
  preguntar, normalizar, exponer HTTP).
- **Errores con significado:** `FallaLectura("limite")` en vez de strings
  sueltos; el adaptador traduce los errores del proveedor al dominio.
- **Nombres que dicen lo que hacen:** `normalizarZona`, `skuDesdeNombre`,
  `respuestaRota`, `armarResultado`.

## Correrlo

Requiere Node 22.9 o más nuevo (corre TypeScript directo, sin compilar).

```bash
cd servicios/importacion-ia
npm install
cp .env.example .env     # poner IMPORTACION_IA_TOKEN y GEMINI_API_KEY
npm start                # http://localhost:4010
npm test                 # tests del caso de uso y de la API
npm run typecheck
```

Desde la raíz del proyecto: `npm run servicio:ia` y `npm run servicio:ia:test`.

En la app (`.env.local` de la raíz):

```
IMPORTACION_IA_URL=http://localhost:4010
IMPORTACION_IA_TOKEN=<el mismo token que en el .env del servicio>
```

Con Docker:

```bash
docker build -t pedidly-importacion-ia servicios/importacion-ia
docker run -p 4010:4010 --env-file servicios/importacion-ia/.env pedidly-importacion-ia
```

## Del lado de la app

- `lib/importacion/lector.ts` — puerto `LectorArchivosIA`.
- `lib/infra/lector-importacion-http.ts` — adaptador que llama a este servicio.
- `lib/importacion/ia.ts` — server action: controla que sea admin y que haya
  archivo, y delega en el puerto.

Si el contrato cambia (columnas en `lib/importacion/tipos.ts` de la app),
actualizar `src/dominio/contrato.ts` acá.
