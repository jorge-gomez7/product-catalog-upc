# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
carga inicial desde CSV a PostgreSQL, API REST (NestJS) y Front (Next.js).

> **Estado:** solución completa: carga inicial, API, Front, importación de CSV desde la
> interfaz, healthchecks y despliegue reproducible con Docker.

## Estructura del repositorio

Monorepositorio con aplicaciones **autónomas**: cada una tiene sus propias dependencias,
lockfile, configuración, compilación y despliegue, sin importaciones cruzadas. Pueden
extraerse a repositorios independientes sin cambios en su lógica.

| Ruta | Contenido |
|---|---|
| `backend/` | API REST — NestJS 11, Prisma 7, PostgreSQL 16 |
| `frontend/` | Front — Next.js 16 (App Router, patrón BFF) |
| `data/productos.csv` | Fuente oficial para la carga inicial (se conserva sin modificaciones) |
| `docker-compose.yml` | PostgreSQL 16 y Adminer opcional (archivo original de la prueba, sin cambios) |
| `docker-compose.app.yml` | Solución completa: inicialización, API y Front (se combina con el anterior) |
| `ia/` | Registro del uso de inteligencia artificial |

## Requisitos

- Docker Desktop (o Docker Engine con Compose v2.24 o superior).
- Node.js 20.12+ o 22 LTS y npm, para generar la configuración local y para el modo desarrollo.
- Puertos libres: 5432 (PostgreSQL), 3000 (API) y 3001 (Front). Todos son configurables.

## Opción A — Arranque completo con Docker (recomendado)

Desde la raíz del repositorio:

```bash
cp .env.example .env                       # variables de PostgreSQL (valores de la prueba)
(cd backend && npm run env:init)           # genera backend/.env con un JWT_SECRET aleatorio local
docker compose -f docker-compose.yml -f docker-compose.app.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.app.yml ps
```

`npm run env:init` no requiere `npm install` y nunca sobrescribe un `backend/.env` existente.
El primer `up --build` descarga imágenes base y dependencias: puede tardar algunos minutos.

El arranque es automático y ordenado; no hay que ejecutar migraciones ni la carga a mano:

1. **db**: PostgreSQL 16 del `docker-compose.yml` original, con healthcheck `pg_isready`.
2. **backend-init**: un paso único que ejecuta `prisma migrate deploy`, crea los usuarios de
   prueba y carga `data/productos.csv` (montado en solo lectura). Al terminar queda en
   estado `Exited (0)`; es lo esperado.
3. **backend**: la API arranca solo si la inicialización terminó con éxito. Su healthcheck
   (`GET /health`) verifica la API y la conexión a PostgreSQL.
4. **frontend**: Next.js arranca cuando la API está *healthy* y se comunica con ella por la
   red interna de Docker (`http://backend:3000`), conservando el patrón BFF.

La inicialización es **idempotente**: reiniciar o volver a levantar los contenedores no
duplica registros, no sobrescribe productos modificados ni elimina datos, porque un lote con
el mismo contenido (SHA-256) no se reimporta y los usuarios existentes no se modifican. Los
datos persisten en el volumen `pgdata`.

| Servicio | URL |
|---|---|
| Front | http://localhost:3001 |
| API | http://localhost:3000 |
| Swagger / OpenAPI | http://localhost:3000/docs |
| Healthcheck de la API | http://localhost:3000/health |

Para cambiar los puertos publicados, define `POSTGRES_PORT`, `BACKEND_PORT` y/o
`FRONTEND_PORT` en el `.env` raíz antes de levantar los servicios.

### Detener los servicios

```bash
docker compose -f docker-compose.yml -f docker-compose.app.yml stop     # detiene y conserva todo
docker compose -f docker-compose.yml -f docker-compose.app.yml down     # elimina contenedores, conserva datos
docker compose -f docker-compose.yml -f docker-compose.app.yml down -v  # también elimina la base de datos
```

## Opción B — Desarrollo local (API y Front sin contenedores)

### 1. Base de datos

```bash
cp .env.example .env
docker compose up -d
docker compose ps          # el servicio "db" debe aparecer como (healthy)
```

Si el puerto 5432 está ocupado, cambia `POSTGRES_PORT` en `.env` y usa el mismo puerto en
`DATABASE_URL` de `backend/.env`.

### 2. Backend

```bash
cd backend
npm install                # instala dependencias y genera el cliente Prisma
npm run env:init           # crea backend/.env con un JWT_SECRET aleatorio
npm run db:migrate         # aplica las migraciones (prisma migrate deploy)
npm run db:load            # carga inicial del CSV + usuarios de prueba (idempotente)
npm run start:dev          # API en http://localhost:3000 — OpenAPI en http://localhost:3000/docs
```

### 3. Front

```bash
cd frontend
npm install
npm run dev                # http://localhost:3001
```

El Front se comunica con la API solo desde su servidor (patrón BFF): la sesión se mantiene
mediante una cookie HttpOnly que contiene el JWT, por lo que el JWT no es accesible desde el
JavaScript del navegador. No requiere configuración para desarrollo local.

## Carga inicial

`npm run db:load` importa `data/productos.csv` y crea los usuarios de prueba. Imprime un
resumen con las filas importadas, duplicadas y rechazadas, y las categorías, subcategorías y
productos creados. Es **idempotente**: volver a ejecutarla no duplica información.

- Las 120 filas quedan registradas en la tabla `import_row` con su texto original, los
  valores normalizados, su estado e incidencias (transformaciones, advertencias, rechazos).
- Resultado con el archivo entregado: **111 productos** (104 sin incidencias y 7 con
  advertencias), 8 filas rechazadas, 1 duplicada, 5 categorías y 17 subcategorías.
- Los UPC se almacenan exactamente como vienen (texto de 12 dígitos, con ceros iniciales).
  Solo se corrigen problemas de formato inequívocos (espacios, mayúsculas, una coma sin
  comillas, una fecha `dd/MM/yyyy` no ambigua); nunca se completan ni inventan datos.
- El único UPC en notación científica del archivo (`4.24E+11`, Id 104) se expande y se marca
  con `upcPrecisionLoss: true`: **no es un identificador original verificado**.
- Un UPC con dígito verificador UPC-A inválido (Id 106) se importa con advertencia, sin
  corregirlo; un UPC de 11 dígitos (Id 103) se rechaza en lugar de completarse.

> El archivo `data/productos.csv` es el original del paquete de la prueba (SHA-256
> `7166e20c…69fe49`). No debe abrirse ni guardarse con Excel: convierte los UPC a notación
> científica y elimina los ceros iniciales.

## Credenciales de prueba

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | admin | Consultar, crear, editar y eliminar |
| `manager@prueba.local` | `Manager123!` | manager | Solo consultar |

Las contraseñas se almacenan únicamente como hash Argon2id.

### Ejemplo de login

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
# {"accessToken":"eyJ...","tokenType":"Bearer","expiresIn":3600}

curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
```

## API

| Método | Ruta | Roles |
|---|---|---|
| POST | `/auth/login` | público (con rate limiting) |
| GET | `/auth/me` | admin, manager |
| GET | `/products` (`?limit=&offset=&upcCode=`) | admin, manager |
| GET | `/products/:id` | admin, manager |
| POST | `/products` | admin |
| PUT | `/products/:id` | admin |
| DELETE | `/products/:id` | admin |
| GET | `/categories` | admin, manager |
| GET | `/categories/:categoryCode/subcategories` | admin, manager |
| POST | `/catalog-imports/preview` (multipart, campo `file`) | admin |
| POST | `/catalog-imports` (multipart, `file` + `expectedSha256`) | admin |
| GET | `/health` (estado de la API y de PostgreSQL; 200 o 503) | público |

Documentación interactiva completa (contratos y errores) en `/docs`.

## Importación de CSV desde la interfaz (valor agregado)

Funcionalidad adicional, **no exigida por la prueba**: los administradores pueden importar
productos desde **Importar CSV** en la barra lateral, en tres pasos.

1. **Seleccionar archivo:** arrastrar y soltar o elegir un `.csv` (máximo 2 MB), con una
   plantilla descargable de datos ficticios.
2. **Previsualización:** resultado real por fila (válido, con advertencias, duplicado,
   rechazado) con filtros. **No modifica la base de datos.**
3. **Resultado definitivo:** productos importados, omitidos, rechazados y lote creado.

Reutiliza el mismo `CatalogImportService` que `npm run db:load`, por lo que aplica las
mismas reglas, la misma trazabilidad (`import_batch`, `import_row`) y la misma idempotencia:

- La confirmación reenvía el archivo con el SHA-256 de la previsualización. Si el contenido
  no coincide, se rechaza (409); si coincide, se revalida todo dentro de una transacción.
- Un archivo con el mismo contenido nunca se importa dos veces, aunque cambie el nombre.
- Los productos existentes no se sobrescriben ni se eliminan; los conflictos se rechazan
  por fila y se informan.
- El archivo solo se procesa en memoria: no se guardan archivos temporales.

## Pruebas

Requieren las dependencias instaladas (`npm install`) y PostgreSQL en ejecución (Opción B, paso 1):

```bash
cd backend
npm test                   # unitarias (Jest)
npm run test:e2e           # e2e contra la base productos_upc_test (se crea y migra automáticamente)

cd ../frontend
npm run lint && npm run typecheck && npm run build
```

Las pruebas e2e nunca usan la base de desarrollo: operan sobre `<base>_test` y se niegan a
ejecutarse contra una base cuyo nombre no termine en `_test`.

## CORS

La API acepta solicitudes desde cualquier origen (`CORS_ORIGINS=*`, requerimiento original),
sin credenciales: la autenticación es por `Authorization: Bearer`, no por cookies. Para un
despliegue restringido, `CORS_ORIGINS` admite una lista de orígenes.

## Configuración y secretos

- No se versiona ningún archivo `.env`; solo plantillas `.env.example`.
- `npm run env:init` genera un `JWT_SECRET` local de 384 bits; nunca sobrescribe un `.env`
  existente.
- La API valida su configuración al arrancar y se niega a iniciar con valores inválidos.

## Resolución de problemas

| Síntoma | Causa y solución |
|---|---|
| `env file ... backend/.env not found` | Falta la configuración local: ejecuta `(cd backend && npm run env:init)`. |
| `port is already allocated` / `address already in use` | Otro proceso usa 5432, 3000 o 3001: define `POSTGRES_PORT`, `BACKEND_PORT` o `FRONTEND_PORT` en el `.env` raíz. |
| `container name "/prueba-upc-db" is already in use` | Ya existe el contenedor de la prueba con otro proyecto Compose: `docker rm -f prueba-upc-db` (sus datos están en el volumen y se conservan) o detén ese proyecto. |
| `backend-init` termina con error | Revisa `docker compose -f docker-compose.yml -f docker-compose.app.yml logs backend-init`. Tras corregir la causa, vuelve a ejecutar `up -d`: la inicialización es idempotente. |
| `backend` o `frontend` no pasan a *healthy* | `docker compose -f docker-compose.yml -f docker-compose.app.yml ps` y `logs backend` / `logs frontend`. La API reporta `503` en `/health` si no alcanza PostgreSQL. |
| El login no mantiene la sesión | Accede por `http://localhost:3001` (no por otra IP). El compose desactiva la cookie `Secure` solo para HTTP local; en HTTPS se elimina `SESSION_COOKIE_SECURE` y la cookie vuelve a ser `Secure`. |
| `429 Too Many Requests` en el login | Rate limiting del login (5 intentos por minuto por cliente). Espera un minuto. |
| Empezar desde cero | `docker compose -f docker-compose.yml -f docker-compose.app.yml down -v` elimina también la base de datos. |

## Supuestos y decisiones

Las desviaciones respecto a la especificación original (p. ej. login por `POST`, token con
expiración de 1 hora, sesión en cookie HttpOnly en lugar de localStorage, token en la cabecera `Authorization` también en las mutaciones,
`DELETE /products/:id`, contraseñas con hash, errores sin detalle interno), junto con su
justificación y el objetivo funcional preservado, se documentan en
[`ia/planes/02-plan-tecnico-aprobado.md`](ia/planes/02-plan-tecnico-aprobado.md).

Estas desviaciones preservan los objetivos funcionales, pero **no representan un cumplimiento
literal** de todas las instrucciones técnicas originales del enunciado.
