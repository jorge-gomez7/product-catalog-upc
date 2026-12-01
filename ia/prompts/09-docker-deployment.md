# 09 - Bloque 8: Docker, healthchecks y automatización del despliegue

**Fecha:** 2026-12-01 (UTC; 2026-11-30 en hora local, UTC−6)
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Despliegue reproducible

## Prompt utilizado (extracto)

```text
# Bloque 8 — Docker, healthchecks y automatización del despliegue
El objetivo de este bloque es garantizar que el evaluador pueda clonar el repositorio y
levantar la aplicación fácilmente, con una configuración reproducible.
1. Docker: conservar el docker-compose.yml original; si es necesario, un archivo Compose
   adicional; Dockerfiles independientes multi-stage; npm ci; usuarios sin privilegios;
   .dockerignore; sin secretos ni .env reales en las imágenes.
2. Configuración y arranque: env:init, PostgreSQL, prisma migrate deploy, usuarios, carga
   del CSV original, NestJS y Next.js; automatizado, sin condiciones de carrera,
   idempotente; comunicación interna por la red de Docker conservando el BFF.
3. Healthchecks: PostgreSQL, backend (aplicación + PostgreSQL), frontend (HTTP); sin
   información sensible.
4. Seguridad: cookies en localhost por HTTP sin debilitar HTTPS; secretos solo en servidor;
   sin NEXT_PUBLIC secretos; límites de carga CSV compatibles; no modificar procesos,
   contenedores ni volúmenes ajenos; no modificar el CSV.
5. Validación en un entorno Docker aislado [...] No alterar los datos de desarrollo.
6. Documentación: README y ia/prompts/09-docker-deployment.md.
7. Restricciones: sin nuevas funcionalidades de negocio, sin rediseño, sin staging/commits/push.
```

## Decisiones técnicas

| Decisión | Alternativas evaluadas | Justificación |
|---|---|---|
| `docker-compose.app.yml` combinado con el `docker-compose.yml` original (sin modificarlo) | Editar el compose original | Se respeta el archivo entregado; el servicio `db` y su healthcheck se reutilizan tal cual |
| Servicio `backend-init` (misma imagen) con `prisma migrate deploy` + `db:load`, y `backend` dependiente de `service_completed_successfully` | Migrar y cargar en el arranque de la API; script de espera | Orden determinista sin condiciones de carrera; la API no arranca si la inicialización falla |
| Idempotencia heredada de la importación (lote por SHA-256, `ensureUser` sin sobrescritura) | Marcadores o scripts propios | Reiniciar no duplica, no sobrescribe productos editados ni elimina datos |
| CSV montado en solo lectura (`./data:/app/data:ro`) | Copiarlo a la imagen | La imagen del backend no depende de la estructura del monorepo y el CSV no puede modificarse |
| `backend/.env` (generado por `env:init`) como `env_file` en tiempo de ejecución; `DATABASE_URL` sobrescrita hacia el servicio `db` | Secretos en el compose o en la imagen | El `JWT_SECRET` nunca entra en una imagen ni en el repositorio (`.dockerignore` excluye `.env*`) |
| `prisma` movido a `dependencies` | Instalar el CLI aparte en la imagen | `migrate deploy` se ejecuta con la versión exacta del lockfile, con `npm ci --omit=dev` |
| Imágenes `node:22-alpine` | `node:22-bookworm-slim` + `apt-get install openssl` | La red del entorno no alcanzaba `deb.debian.org` y la imagen slim no trae `libssl`; Alpine incluye `libssl3`/`libcrypto3` sin paquetes extra y Prisma, argon2 y Next.js publican binarios musl |
| Multi-stage: compilación con todas las dependencias; ejecución con dependencias de producción y `dist/` | Imagen única | Imágenes más pequeñas y sin herramientas de compilación |
| Next.js `output: "standalone"` solo con `NEXT_OUTPUT=standalone` (Dockerfile) | Activarlo siempre | `next start` local sigue funcionando sin cambios |
| `USER node` en ambas imágenes | root | Mínimo privilegio |
| `GET /health` público: `{status, database}` con `SELECT 1` y timeout de 2 s; 503 si la base no responde; `Cache-Control: no-store` | `@nestjs/terminus` | Cubre la necesidad sin dependencias; no expone versiones, hosts ni errores |
| Healthchecks con `node -e fetch(...)` | `curl`/`wget` | Las imágenes no requieren paquetes adicionales |
| `SESSION_COOKIE_SECURE=false` solo en el compose local (HTTP en localhost) | Desactivar `Secure` en el código | En producción la cookie sigue siendo `Secure` por defecto; el compose documenta que se elimina esa línea para HTTPS |
| `TRUST_PROXY=uniquelocal` solo en el compose | Fijar una subred | El Front llega desde la red privada de Docker; el rate limiting del login se aplica por cliente final. La validación de entorno admite ahora los presets de Express (`loopback`, `linklocal`, `uniquelocal`) |
| Puertos publicados configurables (`BACKEND_PORT`, `FRONTEND_PORT`, además de `POSTGRES_PORT`) | Puertos fijos | Evita conflictos en el equipo del evaluador |
| Sin directiva `# syntax=docker/dockerfile:1` | Mantenerla | Evita descargar una imagen adicional de BuildKit; no se usan funciones que la requieran |

## Incidencias durante la implementación

| Incidencia | Tratamiento |
|---|---|
| `apt-get` no alcanzaba `deb.debian.org` dentro del build | Cambio a Alpine (ver decisiones) |
| Al editar el README con texto incrustado en un comando de bash, los backticks del texto se interpretaron como comandos: se ejecutó `cp .env.example .env` (sobrescribiendo el `.env` raíz local, no versionado) y quedó bloqueado un `docker compose up` sin llegar a crear contenedores ni imágenes | Se detuvo el proceso; se verificó que el contenedor y el volumen de desarrollo seguían intactos (111 productos, contenedor sin reinicios) y se restauró el `POSTGRES_PORT` local. Desde entonces la documentación se edita solo con la herramienta de edición de archivos |

| La imagen del backend falló con `ETIMEDOUT` contra `registry.npmjs.org` en el segundo `npm ci` | La etapa de compilación hace `npm prune --omit=dev` y la de ejecución copia `node_modules`: una sola descarga; además, reintentos de npm (`npm_config_fetch_retries`) |

## Resultados de validación (reales)

| Verificación | Resultado |
|---|---|
| Backend: pruebas unitarias / e2e (incluye `/health` y presets de `TRUST_PROXY`) | 127/127 · 104/104 |
| Frontend: typecheck, lint y build (con `output` condicional) | OK |
| Procedimiento local: `npm run build`, `db:status`, `db:load` (idempotente), build del Front | OK; la segunda carga no inserta registros |
| Credenciales `admin@prueba.local` / `manager@prueba.local` contra la API | 200 / 200 |
| Secretos: archivos versionados o pendientes | Solo `.env.example`; el `JWT_SECRET` local no aparece en ningún archivo publicable |
| `backend/.env` y `.env` raíz locales | Válidos según la validación de entorno de la API (sin imprimir secretos) |
| `docker compose ... config` con el compose original + `docker-compose.app.yml` | Válido; `docker-compose.yml` sin cambios |
| Imágenes (`node:22-alpine`, usuario `node`, sin ningún `.env` dentro) | Backend 170 MB · Front 335 MB |

### Validación de punta a punta en un entorno Docker aislado

Se usó una copia limpia del repositorio (archivos versionados más los cambios pendientes, sin
`.env`, `node_modules` ni builds) y un proyecto Compose separado (`upc-validate`, puertos 5452,
3200 y 3201, volumen propio), sin tocar el contenedor ni el volumen de desarrollo.

| Verificación | Resultado |
|---|---|
| `env:init` sin `npm install` en el clon limpio | `backend/.env` generado |
| Arranque desde base vacía: `db` healthy → `backend-init` `Exited (0)` → `backend` healthy → `frontend` healthy | ✅ |
| Migraciones (`prisma migrate deploy`), usuarios y carga | 2 migraciones aplicadas; 111 productos; admin y manager creados |
| `GET /health` | 200 `{"status":"ok","database":"up"}` |
| Login API admin/manager, CRUD de producto temporal, 403 del manager, 401 sin token | ✅ |
| Login en la UI por HTTP (cookie HttpOnly, no `Secure` solo en el compose local; JWT inaccesible a JavaScript) | ✅ |
| Catálogo en la UI e importación gráfica de CSV (previsualización y resultado definitivo) | ✅ |
| Restricciones del manager en la UI (sin importación ni alta; acceso directo restringido) | ✅ |
| `down` y `up` sin `-v`: persistencia (112 productos) y producto modificado conservado | ✅ |
| Idempotencia: la segunda inicialización no inserta registros ni modifica usuarios | ✅ |

Durante esta validación se detectó y corrigió un defecto: el `postinstall` de `npm ci`
generaba el cliente Prisma antes de copiar `tsconfig.json`, con imports `.ts` que no resolvían
tras compilar (`MODULE_NOT_FOUND` en `backend-init`). Se agregó `npx prisma generate` después
de copiar el código fuente; la capa de dependencias se mantiene en caché. También se evitó que
`backend` y `backend-init` compilaran la misma imagen en paralelo (`pull_policy: never` en
`backend-init`).

## Matriz de cumplimiento contra el PDF

Leyenda: ✅ cumple · ✅* desviación documentada: preserva el objetivo funcional, pero **no
es un cumplimiento literal** de la instrucción técnica original (ver
`ia/planes/02-plan-tecnico-aprobado.md`).

| Requisito | Estado | Evidencia / nota |
|---|---|---|
| Stack NestJS + Next.js + PostgreSQL (compose entregado) | ✅ | `backend/`, `frontend/`, `docker-compose.yml` original |
| HU-01.1 Categoría → SubCategorías → Productos | ✅ | FKs en la migración; `GET /categories`, `GET /categories/:code/subcategories` |
| HU-01.2 Un producto pertenece a una sola SubCategoría | ✅ | `product.subcategory_code` NOT NULL con FK |
| HU-01.3 Cargar todas las filas tal como vienen | ✅* | Las 120 filas quedan trazadas en `import_row` con su texto original; 111 productos válidos; los rechazos se registran con su motivo |
| HU-01.4 Resumen de la carga | ✅ | Salida de `npm run db:load` |
| HU-01.5 Re-ejecución sin duplicar | ✅ | Lote identificado por SHA-256 del contenido |
| HU-01.6 Usuarios admin y manager | ✅ | Creados por `db:load` (Argon2id) |
| HU-01 DoD: migraciones, comando documentado, relaciones | ✅ | `prisma/migrations`, README |
| UPC "numérico" | ✅* | `CHAR(12)` con CHECK de 12 dígitos (preserva ceros iniciales) |
| HU-02.1 Tabla con descripción, UPC, categoría, subcategoría, fechas | ✅ | `/products` |
| HU-02.2 Detalle | ✅ | `/products/:id` |
| HU-02.3 404 si no existe | ✅ | API y vista de "producto no existe" |
| HU-02.4 Obligatorios validados en Front y API (400) | ✅ | Validación compartida + DTO |
| HU-02.5 UPC duplicado | ✅ | 409 de la API + verificación anticipada en el Front |
| HU-02.6 Listas de Categoría/SubCategoría dependientes | ✅ | Formulario de producto |
| HU-02.7 El formulario envía la auditoría | ✅* | La auditoría la asigna el servidor; el formulario la muestra en solo lectura |
| HU-02.8 Eliminación con confirmación | ✅ | Diálogo de confirmación |
| HU-02.9 Token en el body | ✅* | `Authorization: Bearer` desde el servidor de Next.js (BFF) |
| HU-02.10 Mensaje técnico completo en errores | ✅* | Mensaje genérico + `requestId` correlacionado con el log |
| HU-03.1 Login por GET con `X-Jwt-Secret` | ✅* | `POST /auth/login`; secreto solo en el servidor; JWT HS256 con rol |
| HU-03.2 401 indicando usuario o contraseña | ✅* | Mensaje genérico (sin enumeración de usuarios) |
| HU-03.3 401 sin token o con token inválido | ✅ | Guard global |
| HU-03.4 Token en `localStorage` | ✅* | Cookie HttpOnly gestionada por el BFF |
| HU-03.5 Manager → 403 en mutaciones | ✅ | `RolesGuard` |
| HU-03.6 Logout | ✅ | Cookie eliminada, regreso al login |
| HU-03 DoD: token sin expiración | ✅* | `JWT_EXPIRES_IN=1h` configurable |
| HU-04.1–4 Manager: listado, detalle, sin acciones, 403 en la API | ✅ | UI por rol + guards |
| Reglas: obligatorios, UPC único, SubCategoría de la Categoría | ✅ | DTO, índice único, validación de jerarquía |
| Contraseñas legibles desde la BD | ✅* | Hash Argon2id |
| CORS desde cualquier origen | ✅ | `CORS_ORIGINS=*` (D10 reconsiderada) |
| Endpoint `GET /products/:id/delete` | ✅* | `DELETE /products/:id` |
| `POST /load` (opcional) | ✅ | Carga mediante CLI documentada (opción permitida) |
| HU-E1 Pruebas Jest | ✅ | 127 unitarias y 104 e2e |
| HU-E2 `/health` y healthcheck en docker-compose | ✅ | `GET /health` probado en e2e; healthchecks de `db`, `backend` y `frontend` validados en el entorno Docker aislado |
| HU-E3 Selección dependiente | ✅ | Formulario de producto |
| Entregables: commits incrementales, carpeta `ia/`, README | ✅ | Historial, `ia/`, README |
| README: incluir `.env` en el repositorio | ✅* | Solo `.env.example` + `npm run env:init` (D13) |
| Valor agregado (no exigido) | — | Importación de CSV desde la interfaz, rediseño, despliegue Docker |
