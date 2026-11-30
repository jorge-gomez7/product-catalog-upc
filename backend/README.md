# Backend — API del Catálogo de Productos UPC

NestJS 11 · Prisma 7 (driver adapter `pg`) · PostgreSQL 16 · TypeScript estricto.

## Scripts

| Comando | Descripción |
|---|---|
| `npm run env:init` | Crea `.env` desde `.env.example` con un `JWT_SECRET` aleatorio |
| `npm run db:migrate` | Aplica migraciones pendientes (`prisma migrate deploy`) |
| `npm run db:migrate:dev` | Crea/aplica migraciones en desarrollo |
| `npm run db:status` | Estado de las migraciones |
| `npm run start:dev` | API en modo desarrollo |
| `npm run build` / `npm run start:prod` | Compilación y ejecución de producción |
| `npm test` / `npm run test:e2e` | Pruebas unitarias / e2e (Jest) |
| `npm run lint` / `npm run typecheck` | Calidad estática |

## Estructura

```
prisma/
  schema.prisma          modelo de datos
  migrations/            migraciones SQL (incluye restricciones CHECK)
scripts/init-env.mjs     generación del .env local
src/
  config/                validación de variables de entorno (fail fast)
  prisma/                PrismaService (único acceso a persistencia)
  common/                filtro global de errores, requestId, ValidationPipe
  setup-app.ts           configuración transversal (helmet, CORS, validación, OpenAPI)
  main.ts                arranque
```

## Seguridad base

- Validación de configuración al arrancar; `JWT_SECRET` ≥ 32 caracteres.
- `helmet` (cabeceras de seguridad), CORS con allowlist (`CORS_ORIGINS`).
- `ValidationPipe` global con `whitelist` + `forbidNonWhitelisted`.
- Errores con formato uniforme; los 5xx no exponen detalles internos y devuelven un
  `requestId` (cabecera `X-Request-Id`) para correlacionar con el log del servidor.
- Las rutas y logs usan la ruta sin query string para no reflejar datos sensibles.
