# 05 - Bloque 6: frontend Next.js (BFF) y reconsideración de CORS

**Fecha:** 2026-11-30
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Implementación del Front

## Prompt utilizado (extracto)

```text
Se aprueban los resultados funcionales de los bloques 3, 4 y 5, sujetos a la revisión final
del código.

1. Control de versiones: a partir de este momento, nosotros asumiremos completamente la
   responsabilidad del versionamiento. [...] No realizar nuevos commits, push, force push ni
   rebase. [...] Al finalizar cada bloque funcional, proporcionar una propuesta de agrupación
   de archivos y mensajes de commit en inglés siguiendo Conventional Commits.

2. Reconsideración de CORS: se decide cumplir con el requerimiento original de permitir
   solicitudes desde cualquier origen. CORS_ORIGINS=* como predeterminado; permitir el
   comodín en la validación; mantener la allowlist; credentials: false; exponer
   X-Total-Count; conservar autenticación y autorización; actualizar pruebas y documentación.

3. Bloque 6 — Frontend con Next.js, TypeScript, App Router y patrón BFF: login, cookies
   HttpOnly, comunicación con NestJS solo desde el servidor de Next.js, protección de rutas,
   cierre de sesión, sesiones expiradas, rol vía /auth/me, sin exponer el JWT; listado,
   búsqueda por UPC y paginación, detalle, alta, edición, eliminación con confirmación,
   selectores dependientes, auditoría en solo lectura, indicador de precisión comprometida,
   errores de validación y conflictos; no eliminar la advertencia de precisión al editar
   otros campos; roles admin/manager validados también en el servidor de Next.js; interfaz
   administrativa profesional, minimalista, responsiva, azul marino/blanco/grises, accesible.

4. Validaciones: typecheck, ESLint, build, pruebas del backend tras CORS, integración real,
   login/logout, flujos de administrador, restricciones del manager, errores y sesiones
   expiradas, formularios, responsivo. No reportar como exitosa ninguna validación no
   ejecutada.
```

## Decisiones técnicas

| Decisión | Alternativas evaluadas | Justificación |
|---|---|---|
| Next.js 16.4.6 (estable) con React 19 | — | Versión estable vigente; se consultó la documentación incluida en `node_modules/next/dist/docs` (p. ej. `middleware` pasó a llamarse `proxy`) |
| `cacheComponents` y `partialPrefetching` desactivados | Mantener el valor por defecto | Todas las rutas dependen de la sesión del usuario; no hay contenido compartible y se elimina el riesgo de cachear datos de un usuario para otro |
| CSS Modules + tokens CSS propios | Tailwind, librerías de componentes | Cero dependencias de UI y control total de la identidad visual |
| `server-only` en los módulos con acceso al token | Disciplina manual | Garantía en el build de que el JWT no llega al bundle del cliente |
| DAL con `getCurrentUser` (cacheado por petición) contra `GET /auth/me` | Decodificar el JWT en el Front | La API es la autoridad del rol; un token alterado o revocado no se acepta |
| Proxy (antes middleware) solo para redirección optimista | Control de seguridad en el proxy | Recomendación de Next.js: validar cerca de los datos; el proxy descarta cookies expiradas |
| Server Actions con `requireUser` + verificación de rol | Confiar en la UI | Las Server Actions son endpoints públicos |
| Envío manual de formularios (`startTransition(formAction)`) | `<form action>` | React 19 reinicia el formulario tras la acción y desincronizaba los `<select>` controlados (bug detectado en pruebas) |
| Validación compartida cliente/servidor (`product-validation.ts`) | Duplicar reglas | Respuesta inmediata en el cliente sin confiar en él; la API valida de nuevo |
| `TRUST_PROXY=loopback` en la API y reenvío de `X-Forwarded-For` en el login | Mantener el límite por IP del servidor | Con el BFF, todos los logins llegaban desde la IP del servidor de Next.js: el rate limiting se habría compartido entre todos los usuarios. Solo se confía en el encabezado si proviene de un proxy de confianza, por lo que un cliente remoto no puede falsearlo |
| Búsqueda por UPC exacto (formulario GET) | Búsqueda parcial (requiere cambiar el contrato de la API) | Se respeta el contrato aprobado; la búsqueda queda en la URL y funciona sin JavaScript |
| Paginación de 20 elementos en la UI | Listado completo | Solicitada para el Front; la API conserva el listado completo sin parámetros |
| Indicador compacto de precisión en la tabla (icono + leyenda) | Badge completo en cada fila | 110 de 111 filas lo tienen: el badge completo saturaba la tabla; el detalle y el formulario mantienen el aviso completo |

## Problemas detectados durante la validación y soluciones

| Problema | Solución |
|---|---|
| Reinicio automático del formulario de React 19 vaciaba la subcategoría tras un 409 | Envío manual con `startTransition`, datos construidos desde el estado |
| La notificación desaparecía al instante: `router.replace` re-renderizaba la página sin `?notice=` | `window.history.replaceState` (limpia la URL sin navegar) |
| Con la API caída, el login y el layout autenticado no tenían un límite de error | `getCurrentUser().catch()` en el login y `app/error.tsx` raíz |
| Barra fija de acciones con degradado semitransparente que tapaba campos | Fondo sólido con borde |
| Exportar una función desde `page.tsx` no está permitido en Next.js | Movida a `lib/product-id.ts` |
| Helper exportado desde un módulo `"use client"` usado en componentes de servidor | Movido a `lib/notice.ts` |
| Extensión de Chrome para pruebas no conectada | Pruebas con `playwright-core` instalado en un directorio temporal (fuera del proyecto) usando el Chrome existente |

## Resultados de validación

- Backend tras CORS y `TRUST_PROXY`: 110 pruebas unitarias y 83 e2e superadas.
- Frontend: typecheck, ESLint y build de producción sin errores; ningún bundle del cliente
  contiene la URL de la API, el nombre de la cookie, `Bearer` ni el código de servidor.
- Integración real (Chrome headless): 54/54 verificaciones de interfaz en dos ejecuciones
  consecutivas, más 4/4 con la API detenida.
