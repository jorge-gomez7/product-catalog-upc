# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC:
carga inicial desde CSV a PostgreSQL, API REST (NestJS) y Front (Next.js).

> **Estado:** en desarrollo. Completado: infraestructura, configuración segura del backend
> y modelo de datos. Pendiente: carga inicial, autenticación, CRUD y Front.
> Este README se completará al cierre de la implementación.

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
npm run start:dev          # API en http://localhost:3000 — OpenAPI en /docs
```

Pruebas:

```bash
npm test                   # unitarias
npm run test:e2e           # e2e (requiere la base de datos levantada)
```

## Configuración y secretos

- No se versiona ningún archivo `.env`; solo plantillas `.env.example`.
- `npm run env:init` genera un `JWT_SECRET` local de 384 bits; nunca sobrescribe un `.env`
  existente.
- La API valida su configuración al arrancar y se niega a iniciar con valores inválidos
  (p. ej. un `JWT_SECRET` vacío o corto).

## Supuestos y decisiones

Las decisiones técnicas y las desviaciones respecto a la especificación original, con su
justificación y el objetivo funcional preservado, se documentan en
[`ia/planes/02-plan-tecnico-aprobado.md`](ia/planes/02-plan-tecnico-aprobado.md).
