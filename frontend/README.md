# Frontend — Catálogo de Productos UPC

Next.js 16 (App Router) · React 19 · TypeScript estricto · CSS Modules (sin librerías de UI) ·
fuente Geist servida localmente (paquete `geist`, sin peticiones a servicios externos).

## Arquitectura: Backend for Frontend (BFF)

El navegador **nunca** se comunica con la API; la sesión se mantiene con una cookie HttpOnly
que contiene el JWT, inaccesible desde el JavaScript del navegador:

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
      products/import/         importación CSV en tres pasos (solo admin; valor agregado)
    error.tsx, not-found.tsx   estados de error
  lib/
    server/                    solo servidor: config, cliente API, sesión, DAL, catálogo
    product-validation.ts      validación compartida cliente/servidor
    types.ts, format.ts, ...   utilidades sin datos sensibles
  components/
    ui/                        Button, Field, Alert, Badge, Tooltip, Skeleton, Panel, ConfirmDialog,
                               Icon, BrandMark
    layout/                    armazón (barra lateral, cabecera, menú de usuario), encabezado
                               de página con breadcrumbs, notificaciones
    products/                  indicadores, tabla, formulario, paginación, búsqueda, auditoría,
                               código de barras UPC-A, copiar UPC, estados vacíos,
                               asistente de importación CSV
```

La importación CSV conserva el archivo solo en la memoria del navegador entre la
previsualización y la confirmación. Las Server Actions verifican el rol y el tamaño antes
de reenviarlo a la API. `serverActions.bodySizeLimit` es de 3 MB para admitir el límite de
2 MB más el overhead de multipart.

## Accesibilidad

Etiquetas asociadas y errores vinculados con `aria-describedby`, foco en el primer campo
inválido, diálogo de confirmación nativo (`<dialog>`, foco atrapado y Escape), enlace
"Saltar al contenido", notificaciones con `role="status"`, tabla con `caption` y filas
convertidas en tarjetas en pantallas pequeñas, y respeto de `prefers-reduced-motion`.

## Sistema de diseño

Tokens centralizados en `src/app/globals.css` (colores, tipografía, radios, sombras,
movimiento y medidas de layout); ningún componente usa colores sueltos.

| Token | Valor | Uso |
|---|---|---|
| `--navy-900` | `#0F2454` | Barra lateral, títulos |
| `--blue-700` | `#0047AB` | Acción principal |
| `--blue-600` | `#2563EB` | Estado activo, foco |
| `--gray-50` | `#F5F7FA` | Fondo general |
| `--success-*`, `--warning-*`, `--danger-*` | — | Estados semánticos |

Barra lateral contraíble (preferencia guardada en la cookie no sensible `ui-sidebar`),
compacta en tableta y como cajón en móvil. Los indicadores del catálogo se calculan con
los endpoints existentes (sin cambios en la API).
