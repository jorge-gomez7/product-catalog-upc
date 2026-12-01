# Backend — API del Catálogo de Productos UPC

NestJS 11 · Prisma 7 (driver adapter `pg`) · PostgreSQL 16 · TypeScript estricto.

## Scripts

| Comando | Descripción |
|---|---|
| `npm run env:init` | Crea `.env` desde `.env.example` con un `JWT_SECRET` aleatorio |
| `npm run db:migrate` | Aplica migraciones pendientes (`prisma migrate deploy`) |
| `npm run db:migrate:dev` | Crea/aplica migraciones en desarrollo |
| `npm run db:status` | Estado de las migraciones |
| `npm run db:load [-- <csv>]` | Compila y ejecuta la carga inicial (CSV + usuarios de prueba) |
| `npm run db:load:prod` | Carga inicial sobre el build existente (`dist/`) |
| `npm run start:dev` | API en modo desarrollo |
| `npm run build` / `npm run start:prod` | Compilación y ejecución de producción |
| `npm test` / `npm run test:e2e` | Pruebas unitarias / e2e (Jest) |
| `npm run lint` / `npm run typecheck` | Calidad estática |

## Estructura

```
prisma/                  modelo de datos y migraciones SQL (incluyen restricciones CHECK)
scripts/init-env.mjs     generación del .env local
src/
  config/                validación de variables de entorno (fail fast)
  prisma/                PrismaService (único acceso a persistencia)
  common/                filtro global de errores, requestId, validación, pipes
  auth/                  login, JWT, guards globales (autenticación y roles)
  users/                 usuarios y hash Argon2id
  catalog-import/        importación reutilizable (dominio puro + servicio)
  categories/            consulta de Categorías y SubCategorías
  products/              CRUD de productos
  cli/                   adaptadores de consola (db:load)
test/                    pruebas e2e y utilidades (BD productos_upc_test)
```

## Importación reutilizable

`CatalogImportService.importCatalog({ sourceName, content, triggeredBy })` recibe el
contenido como `Buffer` y no depende del sistema de archivos ni de la consola. La CLI
(`src/cli/load-catalog.ts`) es solo un adaptador; un futuro endpoint de carga para
administradores reutilizaría el mismo servicio y traduciría `CatalogImportError` a 400.
La identidad de cada lote es el SHA-256 de su contenido.

## Autenticación y autorización

- `POST /auth/login` → JWT HS256 (`sub`, `username`, `role`, `iat`, `exp`), vigencia
  `JWT_EXPIRES_IN` (1h por defecto). Mensaje genérico ante credenciales inválidas y
  verificación Argon2 en tiempo constante. Rate limiting por IP (`LOGIN_RATE_LIMIT`).
- Guards globales deny-by-default: `JwtAuthGuard` (solo HS256, `exp` obligatorio, claims
  validados) y `RolesGuard` (`@Roles('admin')` en mutaciones). Excepciones con `@Public()`.

## Seguridad base

- Validación de configuración al arrancar; `JWT_SECRET` ≥ 32 caracteres.
- `helmet` (cabeceras de seguridad). CORS: cualquier origen por defecto (`CORS_ORIGINS=*`,
  sin credenciales) o allowlist configurable.
- `TRUST_PROXY` (por defecto `loopback`): la API usa `X-Forwarded-For` solo si proviene de un
  proxy de confianza (el servidor de Next.js), para aplicar el rate limiting por cliente.
- `ValidationPipe` global con `whitelist` + `forbidNonWhitelisted`.
- Errores con formato uniforme; los 5xx no exponen detalles internos y devuelven un
  `requestId` (cabecera `X-Request-Id`) para correlacionar con el log del servidor.
- Las rutas y logs usan la ruta sin query string para no reflejar datos sensibles.
