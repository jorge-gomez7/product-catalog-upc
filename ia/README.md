# Registro de uso de inteligencia artificial

## Objetivo

Documentar de manera transparente el uso de herramientas de inteligencia
artificial durante el análisis, diseño, implementación y validación
de la solución.

La IA se utiliza como herramienta de apoyo al desarrollo. Las decisiones
arquitectónicas, la revisión del código y la aceptación de las propuestas
son responsabilidad del desarrollador.

## Herramientas

| Herramienta | Propósito | Estado |
|---|---|---|
| ChatGPT | Análisis de requerimientos, planificación, revisión de decisiones y generación de referencias visuales (`referencias-visuales/`) | Utilizada |
| Claude Code (Opus 5.5) — sesión principal | Análisis integral, planificación técnica, implementación del backend y del Front, importación CSV, Docker y validación | Utilizada |
| Claude Code — sesión independiente | Rediseño visual (bloques 6.1–6.2, ver [07](prompts/07-redesign-ui.md)) | Utilizada |

Los extractos de prompts incluidos en `prompts/` están identificados como tales: son
fragmentos resumidos (las omisiones se marcan con `[...]`), no transcripciones literales
completas de las conversaciones. Las fechas de los registros corresponden a la hora local
del desarrollador (UTC−6), salvo que se indique UTC explícitamente.

## Metodología

1. Analizar los requerimientos funcionales.
2. Identificar inconsistencias y riesgos técnicos.
3. Evaluar alternativas de implementación.
4. Definir y justificar las decisiones.
5. Implementar incrementalmente.
6. Revisar y validar el código generado.
7. Registrar los resultados y realizar commits.

## Criterios de aceptación de propuestas de IA

- Cumplimiento de los requerimientos funcionales.
- Seguridad e integridad de los datos.
- Mantenibilidad y escalabilidad.
- Separación de responsabilidades.
- Complejidad proporcional al alcance del proyecto.
- Capacidad de validar y defender la implementación.

## Registro de interacciones

- [01 - Análisis y decisiones iniciales](prompts/01-analisis-decisiones-iniciales.md) (ChatGPT)
- [02 - Análisis integral y planificación técnica](prompts/02-analisis-integral-y-planificacion.md) (Claude Code)
- [03 - Aprobación del plan y bloques 0–2](prompts/03-aprobacion-y-bloques-0-2.md) (Claude Code)
- [04 - Bloques 3–5: importación, autenticación y CRUD](prompts/04-bloques-3-5-backend.md) (Claude Code)
- [05 - Bloque 6: frontend y reconsideración de CORS](prompts/05-bloque-6-frontend.md) (Claude Code)
- [06 - Restauración del CSV original y reanálisis](prompts/06-csv-original-y-reanalisis.md) (Claude Code)
- [07 - Bloques 6.1–6.2: rediseño visual y ajustes finales de UI](prompts/07-redesign-ui.md) (Claude Code) · [capturas](capturas-rediseno/) (actualizadas en el bloque 6.2)
- [08 - Bloque 7: importación gráfica de CSV (valor agregado)](prompts/08-csv-upload.md) (Claude Code)
- [09 - Bloque 8: Docker, healthchecks y despliegue](prompts/09-docker-deployment.md) (Claude Code)

## Planes

- [01 - Plan de implementación](planes/01-plan-implementacion.md) (preliminar)
- [02 - Plan técnico aprobado](planes/02-plan-tecnico-aprobado.md) (vigente: desviaciones, modelo, contratos, plan)