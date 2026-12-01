# 03 - Aprobación del plan y ejecución de los bloques 0, 1 y 2

**Fecha:** 2026-11-30
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Implementación — infraestructura, seguridad base y modelo de datos

> **Nota de corrección (posterior):** este registro se basó en una copia de `data/productos.csv`
> alterada al abrirse con Excel (UPC en notación científica, ceros iniciales perdidos). Las
> cifras sobre notación científica y precisión que aparecen aquí no aplican al archivo
> original. Ver [06 - CSV original y reanálisis](06-csv-original-y-reanalisis.md).

## Prompt utilizado (extracto)

```text
He revisado la propuesta técnica. Se aprueba la estrategia general con los siguientes
ajustes y restricciones:

1. Stack y arquitectura: se aprueba Prisma ORM, NestJS con arquitectura modular, Next.js
   App Router con patrón BFF, PostgreSQL, Argon2id, JWT HS256 y autorización mediante
   guards globales.
2. Monorepositorio: utilizar los directorios backend/ y frontend/, manteniendo
   dependencias, configuración, lockfiles, compilación y despliegue independientes. No
   deben existir importaciones cruzadas entre aplicaciones.
3. Variables de entorno: se rechaza la publicación de archivos .env. Utilizar .env.example
   y un mecanismo reproducible de inicialización que genere un JWT_SECRET local aleatorio.
   Excluir archivos sensibles mediante .gitignore.
4. Seguridad: se aprueba POST /auth/login y las desviaciones de seguridad identificadas en
   el análisis. Documentar cada desviación, su justificación técnica y el objetivo
   funcional preservado.
5. JWT: mantener JWT_EXPIRES_IN=1h como valor predeterminado configurable. No implementar
   refresh tokens en esta fase.
6. Integridad de datos: se aprueba la estrategia de trazabilidad e idempotencia de la
   importación. Conservar los valores originales del CSV y registrar las transformaciones,
   advertencias y rechazos. Los UPC provenientes de notación científica no deben
   presentarse como identificadores originales verificados. No realizar correcciones
   semánticas arbitrarias. Validar los conteos mediante la ejecución real de la importación.
7. Escalabilidad: evaluar paginación opcional en el backend, preservando el comportamiento
   funcional solicitado. No introducir complejidad innecesaria.
8. Autorización: mantener la API como autoridad de autenticación y autorización. El
   frontend puede adaptar la interfaz según el rol, pero nunca sustituir las validaciones
   del backend.
9. Documentación: mantener el PDF original disponible localmente para consulta, pero
   excluirlo del repositorio público. Verificar que los archivos de datos y configuración
   no contengan información sensible.
10. Registro de IA: actualizar ia/ con los prompts técnicos utilizados, el plan generado,
    las decisiones aprobadas y las propuestas modificadas o descartadas, incluyendo sus
    justificaciones. Corregir el enlace roto identificado en ia/README.md.
11. Calidad: aplicar SOLID, KISS, YAGNI, separación de responsabilidades y Security by
    Design de manera proporcional al alcance del proyecto. Evitar abstracciones
    innecesarias.

Ejecución autorizada: procede con los bloques 0, 1 y 2 del plan [...]. Ejecuta las
validaciones correspondientes a cada bloque. No des por completada ninguna tarea sin
verificar su funcionamiento. [...] No avances todavía a la implementación de la
importación, autenticación ni CRUD de productos hasta revisar los resultados de estos
bloques.
```

## Propuestas y salidas de herramientas evaluadas durante la ejecución

| Elemento | Decisión | Justificación |
|---|---|---|
| Nest CLI 12 (generador por defecto): proyecto ESM con **Vitest** | Descartado | HU-E1 exige Jest. Se regeneró con Nest CLI 11 (CommonJS + Jest), versión estable y ampliamente documentada |
| `@nestjs/observe` integrado automáticamente por Nest CLI 12 | Descartado | Telemetría hacia un servicio SaaS externo no solicitada; contraria al mínimo privilegio |
| Prisma `latest` = `8.0.0-rc.36` | Descartado | Versión candidata (RC). Se fijó la última estable, `7.10.1`, con versiones exactas |
| `prisma init`: carpetas `.agents/`, `.claude/`, `.windsurf/`, `skills-lock.json` | Descartado | Guías para asistentes de IA ajenas al proyecto |
| `prisma init`: `prisma7.config.ts` + dependencia `dotenv` | Modificado | Renombrado a `prisma.config.ts`; `.env` cargado con `process.loadEnvFile()` nativo (sin dependencia) |
| Vulnerabilidad alta en `effect` (ReDoS), transitiva de `prisma` CLI | Mitigado | `overrides` a `effect@3.22.5` (parche compatible) en lugar de degradar Prisma |
| `@swc/cli`, `@swc/core` del scaffold | Descartado | No se usan (compilador `tsc`); arrastraban vulnerabilidades moderadas |
| Reglas ESLint relajadas del scaffold (`no-explicit-any: off`, `warn`) | Modificado | Elevadas a `error` |
| Comando para detener la API de prueba con `taskkill /IM node.exe` | Descartado (bloqueado por el clasificador de permisos) | Habría terminado todos los procesos Node del equipo; se reemplazó por `timeout` sobre el proceso propio |

## Incidencias del entorno

- **Puertos 5432–5437 ocupados** por un PostgreSQL local y contenedores de otros proyectos.
  No se detuvieron servicios ajenos: se usó `POSTGRES_PORT=5442` en el `.env` local (no
  versionado). La plantilla mantiene 5432 y documenta cómo cambiarlo.
- **Finales de línea:** el CSV usa CRLF. `.gitattributes` lo marca `-text` para conservarlo
  byte a byte (SHA-256 `15f6ed7d…ec6a91`), ya que la trazabilidad de la importación usa
  hashes por línea.

## Resultado

Bloques 0, 1 y 2 completados y verificados. Detalle de validaciones en el resumen de la
sesión y en el historial de commits.
