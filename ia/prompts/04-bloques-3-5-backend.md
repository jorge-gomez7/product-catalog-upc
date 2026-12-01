# 04 - Bloques 3, 4 y 5: importación, autenticación y CRUD

**Fecha:** 2026-11-30
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Implementación del backend

> **Nota de corrección (posterior):** este registro se basó en una copia de `data/productos.csv`
> alterada al abrirse con Excel (UPC en notación científica, ceros iniciales perdidos). Las
> cifras sobre notación científica y precisión que aparecen aquí no aplican al archivo
> original. Ver [06 - CSV original y reanálisis](06-csv-original-y-reanalisis.md).

## Prompt utilizado (extracto)

```text
Se aprueban los resultados de los bloques 0, 1 y 2.
Autorizo la publicación de los siete commits existentes en el repositorio remoto, previa
verificación final de que no contienen secretos, archivos .env ni documentación confidencial.

Procede con la implementación de los bloques 3, 4 y 5 del plan aprobado [...]

Bloque 3 — Importación del catálogo: parser CSV, normalización, validación, persistencia y
trazabilidad; CSV original sin modificaciones; carga idempotente con npm run db:load;
conservar valores originales y registrar transformaciones, advertencias, duplicados y
rechazos; identificar UPC con precisión comprometida; no corregir arbitrariamente
información semántica; verificar conteos reales contra el análisis; usuarios de prueba
con contraseñas hasheadas e idempotentes.

Consideración arquitectónica: CatalogImportService reutilizable e independiente del
mecanismo de entrada (sin sistema de archivos, argumentos de consola ni rutas locales),
para habilitar en el futuro la carga desde la interfaz para administradores sin duplicar
código. La identidad de futuras importaciones no puede depender únicamente del nombre del
archivo y número de línea.

Bloque 4 — POST /auth/login, Argon2id, JWT HS256 (1h por defecto), guards globales
deny-by-default, roles admin/manager, protección contra enumeración, rate limiting,
validación explícita de algoritmo y expiración, 401/403, pruebas unitarias e integración.

Bloque 5 — Categorías y subcategorías; CRUD de productos; relación categoría-subcategoría;
unicidad de UPC en base de datos; errores 400/401/403/404/409; auditoría solo desde el
backend; paginación opcional limit/offset con X-Total-Count manteniendo el arreglo;
listado completo sin parámetros; OpenAPI; pruebas unitarias y E2E.

No modificar procesos, servicios, bases de datos ni contenedores ajenos al proyecto.
No iniciar todavía el frontend.
```

## Decisiones técnicas tomadas durante la implementación

| Decisión | Justificación |
|---|---|
| Nueva tabla `import_batch` identificada por SHA-256 del contenido | Atiende la observación del desarrollador: nombre + línea no identifican una importación. El mismo contenido no se reimporta; otro archivo con el mismo nombre es otro lote |
| Duplicados entre lotes por hash de la fila original | Productos editados o eliminados no reaparecen al cargar otra versión del archivo |
| `CatalogImportService.importCatalog({ sourceName, content: Buffer, triggeredBy })` | Sin dependencia de `fs`, `argv` ni rutas; la CLI es un adaptador. Un futuro endpoint solo debe obtener el `Buffer` y mapear `CatalogImportError` a 400 |
| Límites de tamaño (5 MiB), filas (50 000), UTF-8 estricto, encabezado exacto | Protección para la futura carga desde la interfaz |
| Bloqueo `pg_advisory_xact_lock` + una transacción por importación | Importaciones concurrentes serializadas; todo o nada |
| Lógica pura separada (`csv-parser`, `upc`, `dates`, `row-normalizer`) | Probada con las líneas reales del CSV sin base de datos |
| Expansión de notación científica con aritmética de texto | Evita errores de punto flotante; `upc_precision_loss` marca los UPC no verificables |
| Regla de prefijo de SubCategoría solo para rechazar | Hace el resultado independiente del orden de las filas sin inferir datos |
| Contraseñas semilla en `.env` (`SEED_*_PASSWORD`), no en el código | Valores exigidos por la prueba, configurables y nunca almacenados en claro |
| BD de pruebas `productos_upc_test` en el contenedor del proyecto, con salvaguarda de sufijo `_test` | Las e2e no alteran los datos de desarrollo |
| `GET /auth/login` → 405 con instrucción de usar POST | Guía a quien siga el contrato original sin leer las credenciales de la URL |
| `GET /auth/me` | Permite al Front adaptar la interfaz por rol consultando a la API (autoridad) |
| `stopAtFirstError` + orden de decoradores | Un mensaje claro por campo ("upcCode es obligatorio") |

## Propuestas o resultados de herramientas modificados o descartados

| Elemento | Decisión | Justificación |
|---|---|---|
| `prisma migrate dev` para la segunda migración | Reemplazado | Se niega a ejecutarse en modo no interactivo al eliminar una columna; se generó el SQL con `migrate diff`, se revisó (tabla vacía) y se aplicó con `migrate deploy` |
| Throttler con nombre `login` | Modificado | Emitía `Retry-After-login`; con el nombre `default` emite la cabecera estándar |
| `@ApiHeader` para `X-Total-Count` | Modificado | Lo documentaba como cabecera de petición; se declaró como cabecera de respuesta |
| Heredoc de bash para crear varios archivos | Descartado | Falló al parsear; se usó la herramienta de escritura de archivos |
| Conteo de notación científica del análisis inicial (116) | Corregido | La ejecución real mostró 117: la fila 118 tenía las columnas desplazadas |

## Resultados

- Importación real: 120 filas → 111 productos, 8 rechazadas, 1 duplicada, 5 categorías,
  17 subcategorías, 110 UPC con precisión comprometida. Segunda ejecución: 0 inserciones.
- Pruebas: 103 unitarias y 82 e2e superadas.
