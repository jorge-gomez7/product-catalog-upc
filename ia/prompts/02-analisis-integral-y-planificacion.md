# 02 - Análisis integral y planificación técnica

**Fecha:** 2026-11-30
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Análisis y planificación (sin modificar archivos)

> **Nota de corrección (posterior):** este registro se basó en una copia de `data/productos.csv`
> alterada al abrirse con Excel (UPC en notación científica, ceros iniciales perdidos). Las
> cifras sobre notación científica y precisión que aparecen aquí no aplican al archivo
> original. Ver [06 - CSV original y reanálisis](06-csv-original-y-reanalisis.md).

## Prompt utilizado (transcripción completa)

```text
Actúa como Senior Software Engineer y colaborador técnico del proyecto.

Realiza un análisis integral de los archivos existentes en el directorio raíz, especialmente
el PDF de requerimientos, README.md, docker-compose.yml, .env.example, data/productos.csv y
las decisiones documentadas en ia/.

El repositorio remoto ya fue creado:
https://github.com/jorge-gomez7/product-catalog-upc.git

Necesitamos definir:
- Historias de usuario y criterios de aceptación.
- Reglas de negocio y casos límite.
- Modelo de datos y restricciones de integridad.
- Matriz de roles y permisos.
- Contratos REST.
- Arquitectura interna de ambas aplicaciones.
- Estrategia de carga inicial de datos.
- Estrategia de pruebas.
- Plan incremental de implementación y commits.

Decisiones previamente aprobadas:
- Monorepositorio con frontend y backend autónomos, desacoplados y preparados para una
  futura separación de repositorios.
- NestJS, Next.js y PostgreSQL.
- Dependencias, configuración, compilación y despliegue independientes.
- Comunicación mediante REST y documentación OpenAPI.
- Security by Design, mínimo privilegio y separación de responsabilidades.
- Priorizar buenas prácticas de seguridad frente a especificaciones técnicas vulnerables,
  preservando los objetivos funcionales y documentando las desviaciones.
- Evitar sobreingeniería.
- Conventional Commits.

Considera que tenemos un plazo de aproximadamente siete horas para completar la evaluación.
Prioriza los requerimientos obligatorios y propone una implementación pragmática.

Identifica cualquier contradicción entre los requerimientos y las decisiones adoptadas.

Por ahora, trabaja exclusivamente en modo de análisis y planificación. No modifiques
archivos, no instales dependencias, no generes código y no realices commits.

Presenta tu propuesta para revisión y aprobación.
```

## Resumen de la respuesta de la IA

La IA leyó los archivos y perfiló el CSV con un script de solo lectura. Hallazgos principales:

1. **116 de 120 UPC están en notación científica** (`7.95107E+11`): el archivo pasó por una
   hoja de cálculo y los dígitos reales se perdieron. Hallazgo de negocio, no solo técnico.
2. **Anomalías del CSV:** fila duplicada exacta (Id 2), Id repetido con otro producto (Id 50),
   colisiones de UPC (9/101, 102/103), UPC de 11 dígitos, UPC con la letra `O`, códigos en
   minúsculas, categoría o subcategoría vacía, subcategoría de otra categoría, fecha
   imposible (`2026-02-30`), fecha en formato `dd/MM/yyyy`, fecha de modificación anterior
   al alta, coma sin comillas que desplaza columnas, descripción vacía.
3. **Contradicción central:** "cargar todas las filas tal como vienen" vs. UPC único,
   campos obligatorios y jerarquía válida.
4. **Diez especificaciones inseguras** en la sección de autenticación y en HU-02/HU-03.
5. **Inconsistencia entre materiales:** `.env.example` (`JWT_EXPIRES_IN=1h`) vs. PDF
   (token sin expiración).
6. **Enlace roto** en `ia/README.md`.

Propuestas: tabla de trazabilidad `import_row` para conservar el 100 % de las filas,
idempotencia por línea de origen (no por UPC, para que productos editados o eliminados no
reaparezcan), patrón BFF con cookie `httpOnly`, Prisma como ORM, guards globales
deny-by-default y un plan de 9 bloques con commits por unidad funcional.

El plan resultante, con los ajustes aprobados, está en
[planes/02-plan-tecnico-aprobado.md](../planes/02-plan-tecnico-aprobado.md).

## Evaluación del desarrollador

| Propuesta de la IA | Decisión | Justificación |
|---|---|---|
| Desviaciones de seguridad D1–D12 | Aceptada | Coherente con la decisión de [prompts/01](01-analisis-decisiones-iniciales.md) |
| Prisma, BFF con cookie httpOnly, Argon2id, guards globales | Aceptada | Productividad y seguridad proporcionales al alcance |
| Tabla de trazabilidad e idempotencia por línea | Aceptada | Resuelve la contradicción sin perder registros |
| Directorios `api/` y `web/` | Modificada | Se usan `backend/` y `frontend/` |
| Commitear `.env` con valores de desarrollo | Descartada | Se exige `.env.example` + generación local del secreto |
| Token de 8 h | Modificada | Se mantiene `JWT_EXPIRES_IN=1h` configurable |
| UPC expandidos sin marca de origen | Modificada | No deben presentarse como identificadores verificados → `upc_precision_loss` |
| Conteos esperados del análisis (111/8/1) | Modificada | Deben validarse con la ejecución real de la importación |
| Sin paginación | Modificada | Evaluar paginación opcional sin alterar el comportamiento solicitado |
