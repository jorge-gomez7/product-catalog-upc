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
| D10 | CORS desde cualquier origen | — | **Reconsiderada (bloque 6): se cumple el requerimiento.** `CORS_ORIGINS=*` por defecto, `credentials: false`; allowlist opcional | El Front y otros clientes se conectan sin problemas |
| D11 | Front envía `DateAdded`, `AddedBy`, `UpdatedDate`, `ModifiedBy` | Auditoría falsificable | El servidor los asigna (JWT + reloj); se muestran solo lectura | Auditoría visible y registrada |
| D12 | UPC "como campo numérico" | Pérdida de ceros iniciales | `CHAR(12)` + `CHECK '^[0-9]{12}$'` + índice único | Búsqueda indexada y eficiente |
| D13 | Incluir `.env` en el repositorio | Publicación de secretos | Solo `.env.example` + `npm run env:init` (secreto aleatorio local) | Levantar el proyecto con pasos mínimos |
| D14 | `POST /load` sin token | Endpoint destructivo anónimo | Carga mediante comando CLI (opción permitida por el PDF) | Carga ejecutable con un comando documentado |

> **Reconsideración de D10 (bloque 6).** El comodín es seguro en esta arquitectura: la API no
> usa cookies ni credenciales del navegador (`credentials: false`), solo `Authorization:
> Bearer`. Un sitio de terceros no puede leer ni reutilizar el token de nadie, por lo que CORS
> abierto no amplía la superficie de ataque. Además, con el patrón BFF el navegador no llama a
> la API. Se conserva la allowlist como opción para despliegues restringidos.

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
import_batch id PK, content_sha256 UNIQUE, source_name, byte_size, triggered_by,
             contadores (CHECK: total = importadas + advertencias + duplicadas + rechazadas)
import_row   UNIQUE(batch_id, line_number), row_hash (índice), source_id, raw_line, raw_data,
             normalized_data, status ENUM, issues JSONB[], product_id FK (SET NULL)
```

> **Revisión (bloque 3):** la identidad de un lote pasó de `(source_file, line_number)` a
> `content_sha256`, porque distintos archivos pueden compartir nombre y número de línea
> (pensando en la futura carga desde la interfaz). Migración `import_batch_identity`.

- La Categoría del producto se deriva de su SubCategoría (3FN). La API valida que el par
  `categoryCode`/`subCategoryCode` sea coherente.
- `upc_precision_loss`: los UPC expandidos desde notación científica no se presentan como
  identificadores originales verificados.

## 4. Estrategia de carga inicial

Criterio: solo se corrigen problemas de **formato** con un único resultado posible; nunca
se altera **contenido semántico**. Se conservan los valores originales y se registra cada
transformación, advertencia y rechazo.

> **Revisión (CSV original).** El análisis inicial y los bloques 3–6 usaron por error una copia
> de `data/productos.csv` abierta y guardada con Excel, que convirtió 116 UPC a notación
> científica y eliminó ceros iniciales. Se restauró el archivo original del paquete (SHA-256
> `7166e20c…69fe49`) y se revisaron las reglas. Ver [prompts/06](../prompts/06-csv-original-y-reanalisis.md).

| Caso en el CSV original | Filas | Acción |
|---|---|---|
| UPC de 12 dígitos (incluidos ceros iniciales) | 115 | Se conserva exactamente |
| UPC en notación científica (`4.24E+11`) | Id 104 | Expandir con aritmética de texto, `upc_precision_loss = true`, advertencia |
| UPC con espacios alrededor | Id 107 | Recortar (los dígitos no cambian), incidencia informativa |
| UPC de 11 dígitos | Id 103 | **Rechazo** (antes: completar el cero inicial; se eliminó por falta de evidencia) |
| UPC con letras (`32871O122691`) | Id 105 | Rechazo |
| Dígito verificador UPC-A inválido | Id 106 | Importar con advertencia, sin corregir (regla nueva) |
| Colisión de UPC con fila previa | Id 101 | Rechazo (`UPC_CONFLICT`) |
| Fila duplicada exacta | Id 2 | `DUPLICATE` |
| Id de origen repetido con otro producto | Id 50 | Importar con advertencia |
| Códigos en minúsculas | Id 108 | Normalizar a mayúsculas, advertencia |
| Categoría o SubCategoría vacía / jerarquía incoherente | Id 112, 113, 114 | Rechazo |
| Fecha imposible / modificación anterior al alta | Id 115, 117 | Rechazo |
| Fecha `dd/MM/yyyy HH:mm` no ambigua | Id 116 | Convertir a ISO 8601 UTC, advertencia |
| Coma sin comillas que desplaza columnas | Id 118 | Reparación estructural, advertencia |
| Descripción vacía | Id 111 | Importar con `null`, advertencia |

Idempotencia en dos niveles: (1) el mismo contenido (SHA-256) nunca genera un lote nuevo;
(2) una fila idéntica a otra ya importada en cualquier lote se marca `DUPLICATE`, por lo que
los productos editados o eliminados no reaparecen.

Supuesto adicional: una SubCategoría nueva solo se crea si su código empieza con el de su
Categoría (`LAC-LEC` → `LAC`), convención presente en el 100 % de las filas válidas. Se usa
para **rechazar**, nunca para inferir: la fila con Categoría vacía no se completa.

### Resultados reales (lote 1, `data/productos.csv` original)

| Métrica | Con el CSV alterado por Excel (descartado) | Con el CSV original |
|---|---|---|
| Filas | 120 | 120 |
| Importadas sin incidencias | 0 | **104** |
| Importadas con advertencias | 111 | **7** (Id 104, 106, 108, 111, 50 bis, 116, 118) |
| Rechazadas | 8 | **8** (Id 101, 103, 105, 112, 113, 114, 115, 117) |
| Duplicadas | 1 | **1** (segunda aparición del Id 2) |
| Categorías / SubCategorías | 5 / 17 | 5 / 17 |
| UPC con precisión comprometida | 110 | **1** (Id 104) |
| UPC almacenados idénticos al archivo | — | 110 de 111 (el restante es el Id 104) |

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

**Paginación (implementada en el bloque 5):** `GET /products` sin parámetros devuelve el
listado completo (criterio HU-02). Con `limit` (1–100) y/o `offset` (0–1 000 000) devuelve
una página; `limit` por defecto 50. La respuesta es siempre un arreglo y el total va en
`X-Total-Count`. Filtro opcional `upcCode` para la verificación de duplicados del Front.

Endpoints adicionales: `GET /auth/me` (usuario autenticado, para adaptar la interfaz) y
`GET /auth/login` → 405 con indicación de usar POST (los parámetros no se leen).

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
