# 02 - Plan técnico aprobado

Fecha: 2026-11-30
Herramienta de apoyo: Claude Code (Opus 5.5)
Estado: Aprobado con ajustes (ver [prompts/03](../prompts/03-aprobacion-y-bloques-0-2.md))

Propuesta generada por la IA a partir del análisis del PDF de requerimientos, los archivos
base y las decisiones de [prompts/01](../prompts/01-analisis-decisiones-iniciales.md).
Incluye los ajustes del desarrollador durante la revisión.

---

## 1. Desviaciones respecto a la especificación técnica

Criterio aprobado: preservar el objetivo funcional y reemplazar la solución técnica cuando
introduce una vulnerabilidad conocida.

| # | Especificación original | Riesgo | Implementación | Objetivo funcional preservado |
|---|---|---|---|---|
| D1 | `GET /auth/login?username=&password=` | Credenciales en logs, historial y proxies | `POST /auth/login` con body JSON | Iniciar sesión y obtener `{ accessToken }` |
| D2 | Front envía `X-Jwt-Secret` (`NEXT_PUBLIC_JWT_SECRET`) y la API firma con él | Cualquiera puede emitir tokens con rol admin | El secreto vive solo en el backend; el header no se usa | Token HS256 con el rol incluido |
| D3 | El token no expira | Token robado válido indefinidamente | `JWT_EXPIRES_IN` configurable, predeterminado `1h`; sin refresh tokens | Sesión persistente durante el uso |
| D4 | Token en `localStorage` | Exfiltración por XSS | Cookie `httpOnly` + `SameSite=Lax` gestionada por el servidor Next.js (BFF) | La sesión sobrevive a recargas |
| D5 | Token en el body (campo `token`) en POST/PUT/DELETE | Canal de autenticación no estándar, expuesto en logs de body | `Authorization: Bearer` en todos los métodos; `token` en el body → 400 | Toda operación autenticada |
| D6 | `GET /products/:id/delete` | GET con efectos (CSRF, prefetch, crawlers) | `DELETE /products/:id` | Eliminar desde el listado con confirmación |
| D7 | 401 distingue "usuario no existe" / "contraseña incorrecta" | Enumeración de usuarios | Mensaje genérico, verificación en tiempo constante, rate limit | El usuario sabe que el acceso falló |
| D8 | Contraseña legible desde la BD | Exposición masiva de credenciales | Hash Argon2id; soporte restablece, no consulta | Resolver olvidos de contraseña |
| D9 | Error 500 con mensaje técnico completo | Filtración de stack, SQL, versiones | Mensaje genérico + `requestId`; detalle solo en log | Soporte identifica el error rápidamente |
| D10 | CORS desde cualquier origen | Superficie de ataque innecesaria | Allowlist `CORS_ORIGINS` | El Front se conecta sin problemas |
| D11 | Front envía `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy` | Auditoría falsificable | El servidor los asigna (JWT + reloj); se muestran solo lectura | Auditoría visible y registrada |
| D12 | UPC "como campo numérico" | Pérdida de ceros iniciales | `CHAR(12)` + `CHECK '^[0-9]{12}$'` + índice único | Búsqueda indexada y eficiente |
| D13 | Incluir `.env` en el repositorio | Publicación de secretos | Solo `.env.example` + `npm run env:init` (secreto aleatorio local) | Levantar el proyecto con pasos mínimos |
| D14 | `POST /load` sin token | Endpoint destructivo anónimo | Carga mediante comando CLI (opción permitida por el PDF) | Carga ejecutable con un comando documentado |

## 2. Contradicciones detectadas en el material

| Contradicción | Resolución |
|---|---|
| "Cargar todas las filas tal como vienen" vs. UPC único / campos obligatorios / jerarquía | Todas las filas se registran en `import_row` con su línea original; solo las válidas generan productos |
| "UPC siempre de 12 dígitos" vs. datos reales | Normalización de formato documentada + cuarentena (sección 4) |
| `Id` del CSV parece identificador pero se repite | Se conserva como `source_id`; PK propia en `product` |
| Modelo conceptual pide "nombre" de categoría; el CSV solo trae códigos | `name` opcional; no se inventan nombres |
| `.env.example` original: `JWT_EXPIRES_IN=1h` vs. PDF: "no expira" | Se adopta 1h (D3) |
| HU-E1 exige Jest; Nest CLI 12 genera Vitest | Se usa NestJS 11 (CommonJS + Jest) |

## 3. Modelo de datos

```
category     code PK (^[A-Z0-9]+$), name?
subcategory  code PK, category_code FK→category (RESTRICT)
product      id PK, upc_code CHAR(12) UNIQUE CHECK ^[0-9]{12}$,
             upc_precision_loss BOOL, upc_description?, subcategory_code FK (RESTRICT),
             date_added/updated_date TIMESTAMPTZ(0) CHECK updated >= added,
             added_by/modified_by NOT BLANK
app_user     id PK, username UNIQUE (minúsculas), password_hash, role ENUM, is_active
import_row   UNIQUE(source_file, line_number), row_hash, source_id, raw_line, raw_data,
             normalized_data, status ENUM, issues JSONB[], product_id FK (SET NULL)
```

- La Categoría del producto se deriva de su SubCategoría (3FN). La API valida que el par
  `categoryCode`/`subCategoryCode` sea coherente.
- `upc_precision_loss`: los UPC expandidos desde notación científica no se presentan como
  identificadores originales verificados.

## 4. Estrategia de carga inicial

Criterio: solo se corrigen problemas de **formato** con un único resultado posible; nunca
se altera **contenido semántico**. Se conservan los valores originales y se registra cada
transformación, advertencia y rechazo.

| Caso en el CSV | Acción prevista |
|---|---|
| UPC en notación científica | Expandir a 12 dígitos, `upc_precision_loss = true`, advertencia |
| UPC numérico de 11 dígitos | Completar cero inicial, advertencia |
| UPC con letras (`32871O122691`) | Rechazo |
| Colisión de UPC con fila previa | Rechazo (`UPC_CONFLICT`) |
| Fila duplicada exacta | `DUPLICATE` |
| Id de origen repetido con otro producto | Importar con advertencia |
| Códigos en minúsculas | Normalizar a mayúsculas, advertencia |
| Categoría o SubCategoría vacía / jerarquía incoherente | Rechazo |
| Fecha imposible / fecha de modificación anterior al alta | Rechazo |
| Fecha `dd/MM/yyyy HH:mm` no ambigua | Convertir a ISO 8601 UTC, advertencia |
| Coma sin comillas que desplaza columnas | Reparación estructural, advertencia |
| Descripción vacía | Importar con `null`, advertencia |

Idempotencia por `(source_file, line_number)` + `row_hash`: una fila ya procesada no se
reimporta, aunque el producto haya sido editado o eliminado. **Los conteos finales se
validarán con la ejecución real de la importación.**

## 5. Roles y permisos

| Endpoint | Anónimo | manager | admin |
|---|---|---|---|
| `POST /auth/login`, `GET /health` | ✅ | ✅ | ✅ |
| `GET /products`, `GET /products/:id`, `GET /categories…` | 401 | ✅ | ✅ |
| `POST/PUT/DELETE /products…` | 401 | 403 | ✅ |

Guards globales deny-by-default (`@Public()`, `@Roles('admin')`). La API es la autoridad;
el Front solo adapta la interfaz.

## 6. Contratos REST

| Método | Ruta | Respuestas |
|---|---|---|
| POST | `/auth/login` | 200, 400, 401, 429 |
| GET | `/products` | 200, 401 |
| GET | `/products/:id` | 200, 400, 401, 404 |
| POST | `/products` | 201, 400, 401, 403, 409 |
| PUT | `/products/:id` | 200, 400, 401, 403, 404, 409 |
| DELETE | `/products/:id` | 204, 401, 403, 404 |
| GET | `/categories` · `/categories/:code/subcategories` | 200, 401, 404 |
| GET | `/health` | 200, 503 |

Formato de error: `{ statusCode, error, code, message, details?, requestId, timestamp, path }`.

**Paginación (evaluación solicitada):** `GET /products` sin parámetros devuelve el listado
completo (criterio HU-02). Se propone paginación opcional con `limit`/`offset` y la cabecera
`X-Total-Count`, manteniendo la respuesta como arreglo para no cambiar el contrato. Se
decidirá al implementar el bloque 5.

## 7. Estrategia de pruebas

- Unitarias (Jest): normalización/validación del CSV con las filas anómalas reales, reglas
  de productos, autenticación y guards de rol.
- e2e (Jest + supertest contra PostgreSQL): seguridad base, flujo de login, CRUD, 401/403,
  idempotencia de la carga.
- Front: lint, typecheck y checklist manual.

## 8. Plan incremental

| Bloque | Contenido |
|---|---|
| 0 | Repositorio, `.gitignore`, documentación e IA |
| 1 | NestJS, validación de entorno, seguridad base |
| 2 | Prisma, modelo de datos, migración con restricciones, PostgreSQL |
| 3 | Importación idempotente + usuarios semilla |
| 4 | Autenticación y autorización |
| 5 | Categorías y productos |
| 6 | Front Next.js (BFF) |
| 7 | Extras: `/health`, Docker, e2e |
| 8 | README final, registro de IA, validación desde clon limpio |
