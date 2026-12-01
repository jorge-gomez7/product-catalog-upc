# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
carga inicial desde CSV a PostgreSQL, API REST (NestJS) y Front (Next.js).

> **Estado:** backend y Front completos. Pendiente: extras (/health, Docker) y revisión final.

## Estructura del repositorio

Monorepositorio con aplicaciones **autónomas**: cada una tiene sus propias dependencias,
lockfile, configuración, compilación y despliegue, sin importaciones cruzadas. Pueden
extraerse a repositorios independientes sin cambios en su lógica.

| Ruta | Contenido |
|---|---|
| `backend/` | API REST — NestJS 11, Prisma 7, PostgreSQL 16 |
| `frontend/` | Front — Next.js 16 (App Router, patrón BFF) |
| `data/productos.csv` | Fuente oficial para la carga inicial (se conserva sin modificaciones) |
| `docker-compose.yml` | PostgreSQL 16 (y Adminer opcional) |
| `ia/` | Registro del uso de inteligencia artificial |

## Requisitos

- Node.js 20.12+ o 22 LTS, npm
- Docker Desktop (o Docker Engine + Compose v2)

## Puesta en marcha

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
npm run db:migrate         # aplica las migraciones
npm run db:load            # carga inicial del CSV + usuarios de prueba
npm run start:dev          # API en http://localhost:3000 — OpenAPI en http://localhost:3000/docs
```

### 3. Front

```bash
cd frontend
npm install
npm run dev                # http://localhost:3001
```

El Front se comunica con la API solo desde su servidor (patrón BFF): el navegador nunca recibe
el JWT, que se guarda en una cookie HttpOnly. No requiere configuración para desarrollo local.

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

```bash
cd backend
npm test                   # unitarias (Jest)
npm run test:e2e           # e2e contra la base productos_upc_test (se crea automáticamente)
```

## CORS

La API acepta solicitudes desde cualquier origen (`CORS_ORIGINS=*`, requerimiento original),
sin credenciales: la autenticación es por `Authorization: Bearer`, no por cookies. Para un
despliegue restringido, `CORS_ORIGINS` admite una lista de orígenes.

## Configuración y secretos

- No se versiona ningún archivo `.env`; solo plantillas `.env.example`.
- `npm run env:init` genera un `JWT_SECRET` local de 384 bits; nunca sobrescribe un `.env`
  existente.
- La API valida su configuración al arrancar y se niega a iniciar con valores inválidos.

## Supuestos y decisiones

Las desviaciones respecto a la especificación original (p. ej. login por `POST`, token con
expiración de 1 hora, sesión en cookie HttpOnly en lugar de localStorage, token en la cabecera `Authorization` también en las mutaciones,
`DELETE /products/:id`, contraseñas con hash, errores sin detalle interno), junto con su
justificación y el objetivo funcional preservado, se documentan en
[`ia/planes/02-plan-tecnico-aprobado.md`](ia/planes/02-plan-tecnico-aprobado.md).
