# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
carga inicial desde CSV a PostgreSQL, API REST (NestJS) y Front (Next.js).

> **Estado:** backend completo (carga inicial, autenticación, autorización y CRUD).
> Pendiente: Front (Next.js). Este README se completará al cierre de la implementación.

## Estructura del repositorio

Monorepositorio con aplicaciones **autónomas**: cada una tiene sus propias dependencias,
lockfile, configuración, compilación y despliegue, sin importaciones cruzadas. Pueden
extraerse a repositorios independientes sin cambios en su lógica.

| Ruta | Contenido |
|---|---|
| `backend/` | API REST — NestJS 11, Prisma 7, PostgreSQL 16 |
| `frontend/` | Front — Next.js (pendiente) |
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

## Carga inicial

`npm run db:load` importa `data/productos.csv` y crea los usuarios de prueba. Imprime un
resumen con las filas importadas, duplicadas y rechazadas, y las categorías, subcategorías y
productos creados. Es **idempotente**: volver a ejecutarla no duplica información.

- Las 120 filas quedan registradas en la tabla `import_row` con su texto original, los
  valores normalizados, su estado e incidencias (transformaciones, advertencias, rechazos).
- Resultado con el archivo entregado: **111 productos**, 8 filas rechazadas, 1 duplicada,
  5 categorías y 17 subcategorías.
- 110 UPC venían en notación científica (`7.95107E+11`) con dígitos perdidos: se expanden a
  12 dígitos y se marcan con `upcPrecisionLoss: true`, porque **no son identificadores
  originales verificados**.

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

Documentación interactiva completa (contratos y errores) en `/docs`.

## Pruebas

```bash
cd backend
npm test                   # unitarias (Jest)
npm run test:e2e           # e2e contra la base productos_upc_test (se crea automáticamente)
```

## Configuración y secretos

- No se versiona ningún archivo `.env`; solo plantillas `.env.example`.
- `npm run env:init` genera un `JWT_SECRET` local de 384 bits; nunca sobrescribe un `.env`
  existente.
- La API valida su configuración al arrancar y se niega a iniciar con valores inválidos.

## Supuestos y decisiones

Las desviaciones respecto a la especificación original (p. ej. login por `POST`, token con
expiración de 1 hora, token en la cabecera `Authorization` también en las mutaciones,
`DELETE /products/:id`, contraseñas con hash, errores sin detalle interno), junto con su
justificación y el objetivo funcional preservado, se documentan en
[`ia/planes/02-plan-tecnico-aprobado.md`](ia/planes/02-plan-tecnico-aprobado.md).
