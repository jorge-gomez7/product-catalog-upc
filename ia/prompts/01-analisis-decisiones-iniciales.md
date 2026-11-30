# 01 - Análisis técnico y decisiones arquitectónicas

**Fecha:** 2026-11-30
**Herramienta:** ChatGPT
**Fase:** Análisis y diseño de solución

## 1. Objetivo

Realizar un análisis crítico de los requerimientos antes de iniciar
la implementación, identificando riesgos de seguridad, inconsistencias
técnicas y oportunidades de mejora arquitectónica.

La IA se utilizó como apoyo para contrastar criterios técnicos,
evaluar alternativas y analizar las implicaciones de cada decisión.

## 2. Análisis de seguridad y requerimientos

Durante la revisión inicial se identificaron especificaciones técnicas
que podrían comprometer la seguridad, integridad y mantenibilidad
del sistema.

Entre los principales hallazgos se discutieron:

- Gestión del secreto JWT desde el frontend.
- Exposición del secreto mediante encabezados HTTP.
- Almacenamiento de contraseñas sin hashing.
- Tokens de autenticación sin expiración.
- Transmisión de credenciales mediante parámetros de URL.
- Uso de métodos HTTP no acordes con la naturaleza de las operaciones.
- Exposición de variables de entorno sensibles.
- Riesgo de pérdida de integridad de códigos UPC con ceros iniciales.

Se consideró la posibilidad de que estas inconsistencias hubieran
sido incorporadas intencionalmente como parte de la evaluación del
criterio técnico del candidato. Sin embargo, al no existir confirmación,
esta posibilidad no se asumió como un hecho.

### Alternativas evaluadas

**Alternativa A: Implementación literal**

Implementar las especificaciones técnicas tal como fueron redactadas
y documentar posteriormente los riesgos como oportunidades de mejora.

**Alternativa B: Implementación orientada a seguridad**

Preservar los objetivos funcionales y las reglas de negocio,
aplicando buenas prácticas de ingeniería y documentando las
desviaciones respecto a las especificaciones técnicas originales.

### Decisión

Se seleccionó la alternativa B.

Considerando que las historias de usuario fueron redactadas por un
Product Owner con perfil no técnico, se estableció una distinción
entre la necesidad funcional del negocio y la solución técnica
propuesta para satisfacerla.

Se priorizará una implementación segura que preserve la funcionalidad
esperada, evitando introducir vulnerabilidades conocidas.

Las modificaciones de contratos técnicos explícitos serán documentadas
y justificadas, reconociendo su posible impacto en mecanismos de
evaluación automatizada.

### Criterios de implementación

- Gestión de secretos exclusivamente del lado del servidor.
- Hashing seguro de contraseñas.
- Expiración configurable de tokens.
- Autenticación y autorización centralizadas en el backend.
- Validación de permisos independientemente de la interfaz.
- Uso semánticamente correcto de métodos HTTP.
- Protección de credenciales y variables de entorno.
- Preservación de la integridad de los identificadores UPC.

## 3. Estrategia de repositorios

Se evaluaron las arquitecturas monorepo y multirepo considerando
el alcance actual del producto y su potencial evolución dentro
de un entorno institucional.

### Monorepo

Ventajas identificadas:

- Trazabilidad centralizada.
- Reproducibilidad del entorno.
- Cambios atómicos entre aplicaciones.
- Documentación centralizada.
- Menor complejidad operativa inicial.

Limitaciones identificadas:

- Menor granularidad en los permisos de lectura del código.
- Posible crecimiento del acoplamiento entre aplicaciones.
- Necesidad de establecer límites arquitectónicos explícitos.

### Multirepo

Ventajas identificadas:

- Segregación de acceso al código fuente.
- Aplicación del principio de mínimo privilegio.
- Mayor aislamiento entre equipos y proveedores externos.
- Independencia de los ciclos de versionamiento y despliegue.

Limitaciones identificadas:

- Mayor complejidad de coordinación.
- Gestión distribuida de contratos y versiones.
- Mayor esfuerzo para reproducir el entorno completo.

### Consideraciones institucionales

Durante el análisis se contempló un escenario futuro en el que
diferentes equipos o proveedores externos pudieran participar
en el mantenimiento del sistema.

En dicho escenario, un proveedor responsable exclusivamente del
frontend no necesariamente debería disponer de acceso al código
fuente del backend.

Esta consideración llevó a cuestionar la propuesta inicial de
monorepositorio y evaluar mecanismos que permitieran una futura
segregación de responsabilidades y permisos.

También se estableció que la estrategia de repositorios no determina
por sí misma la capacidad de procesamiento ni la escalabilidad
horizontal de las aplicaciones.

### Decisión

Adoptar un monorepositorio con aplicaciones autónomas, desacopladas
y preparadas para una eventual separación en repositorios
independientes.

Esta decisión responde al alcance actual del proyecto, facilita
su evaluación y reduce la complejidad operativa inicial, sin
introducir dependencias estructurales que dificulten su evolución.

### Restricciones arquitectónicas

- Gestión independiente de dependencias.
- Configuración independiente por aplicación.
- Procesos independientes de compilación y despliegue.
- Comunicación mediante contratos REST.
- Documentación de contratos mediante OpenAPI.
- Ausencia de importaciones directas entre aplicaciones.
- Acceso a la persistencia exclusivamente desde el backend.
- Capacidad de contenerización independiente.
- Backend sin dependencia de sesiones almacenadas localmente.
- Separación explícita de responsabilidades.

### Estrategia de evolución

Ante una futura necesidad de segregación organizacional, las
aplicaciones podrán extraerse a repositorios independientes
conservando su historial relevante mediante herramientas como
git-filter-repo.

La transición requerirá ajustes en infraestructura, pipelines,
configuración y permisos, pero no debería requerir modificaciones
sustanciales en la lógica de negocio.

La segregación efectiva de acceso al código requerirá repositorios
privados y políticas de permisos independientes.

## 4. Evaluación de propuestas de IA

| Propuesta | Decisión | Justificación |
|---|---|---|
| Implementación segura frente a especificaciones vulnerables | Aceptada | Preservar seguridad e integridad sin alterar los objetivos funcionales. |
| Monorepositorio convencional | Modificada | Incorporar restricciones explícitas de autonomía, desacoplamiento y portabilidad. |
| Multirepositorio con Git Submodules | Descartada | Complejidad adicional no justificada para el alcance actual. |
| Nx o Turborepo | Descartada para esta fase | Evitar incorporar herramientas de orquestación sin una necesidad demostrada. |
| Documentación de decisiones arquitectónicas | Aceptada | Facilitar trazabilidad, mantenimiento y defensa técnica. |
| Commits incrementales por unidades funcionales | Aceptada | Garantizar trazabilidad y facilitar la revisión de cambios. |

## 5. Principios de ingeniería adoptados

- Security by Design.
- Principle of Least Privilege.
- Separation of Concerns.
- Single Responsibility Principle.
- Loose Coupling.
- Defense in Depth.
- KISS.
- YAGNI.

Estos principios actuarán como criterios de diseño y revisión,
evitando incorporar patrones o abstracciones cuya complejidad
no esté justificada por los requerimientos actuales.

## 6. Resultado de la interacción

El análisis permitió establecer una estrategia arquitectónica
orientada a seguridad, mantenibilidad, reproducibilidad y
capacidad de evolución.

Las propuestas generadas por la IA fueron contrastadas con
criterios técnicos y escenarios de crecimiento planteados por
el desarrollador.

La decisión final no corresponde a una aceptación automática
de las recomendaciones de la IA, sino a un proceso de evaluación
de alternativas y análisis de sus implicaciones.

## 7. Estado

- Análisis inicial: completado.
- Estrategia arquitectónica: definida.
- Criterios de seguridad: definidos.
- Implementación: pendiente.
- Validación técnica: pendiente.

Este documento resume las interacciones y decisiones relevantes
de la fase de análisis. No constituye una transcripción literal
de la conversación ni evidencia de funcionalidades implementadas.
