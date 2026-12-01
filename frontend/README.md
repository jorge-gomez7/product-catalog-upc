# Frontend — Catálogo de Productos UPC

Next.js 16 (App Router) · React 19 · TypeScript estricto · CSS Modules (sin librerías de UI).

## Arquitectura: Backend for Frontend (BFF)

El navegador **nunca** se comunica con la API ni recibe el JWT:

```
Navegador ──(cookie HttpOnly)──▶ Servidor Next.js ──(Authorization: Bearer)──▶ API NestJS
```

- El login (Server Action) obtiene el JWT de la API y lo guarda en la cookie `upc_session`
  (`HttpOnly`, `SameSite=Lax`, `Secure` en producción, misma vigencia que el token).
- Las páginas (Server Components) y las Server Actions leen la cookie y llaman a la API desde
  el servidor. Los módulos con acceso al token importan `server-only`: el build falla si se
  importan desde código cliente.
- `src/proxy.ts` hace redirecciones optimistas (sin sesión o con token expirado). **No es el
  control de seguridad**: cada página y acción valida la sesión con `GET /auth/me`.
- El rol se obtiene de la API, que es la autoridad. La interfaz oculta las acciones no
  permitidas y las Server Actions vuelven a verificar el rol antes de actuar.

## Puesta en marcha

Requiere la API en ejecución (ver `../backend`).

```bash
npm install
npm run dev          # http://localhost:3001
# o producción:
npm run build && npm start
```

Configuración opcional en `.env.local` (ver `.env.example`): `API_URL` (por defecto
`http://localhost:3000`) y `SESSION_COOKIE_SECURE`. Ninguna variable usa el prefijo
`NEXT_PUBLIC_`.

## Scripts

| Comando | Descripción |
|---|---|
| `npm run dev` | Desarrollo en el puerto 3001 |
| `npm run build` / `npm start` | Build y servidor de producción (puerto 3001) |
| `npm run lint` / `npm run typecheck` | Calidad estática |

## Estructura

```
src/
  proxy.ts                     redirección optimista de rutas protegidas
  app/
    login/                     pantalla y Server Action de inicio de sesión
    session-actions.ts         cierre de sesión
    (app)/                     rutas autenticadas (layout con cabecera)
      products/                listado, detalle, alta, edición y Server Actions
    error.tsx, not-found.tsx   estados de error
  lib/
    server/                    solo servidor: config, cliente API, sesión, DAL, catálogo
    product-validation.ts      validación compartida cliente/servidor
    types.ts, format.ts, ...   utilidades sin datos sensibles
  components/
    ui/                        Button, Field, Alert, Badge, Skeleton, Panel, ConfirmDialog, Icon
    layout/                    cabecera, encabezado de página, notificaciones
    products/                  tabla, formulario, paginación, búsqueda, auditoría
```

## Accesibilidad

Etiquetas asociadas y errores vinculados con `aria-describedby`, foco en el primer campo
inválido, diálogo de confirmación nativo (`<dialog>`, foco atrapado y Escape), enlace
"Saltar al contenido", notificaciones con `role="status"`, tabla con `caption` y filas
convertidas en tarjetas en pantallas pequeñas, y respeto de `prefers-reduced-motion`.
