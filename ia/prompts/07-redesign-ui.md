# 07 - Bloques 6.1–6.2: rediseño visual del frontend y ajustes finales

**Fecha:** 2026-11-30 / 2026-12-01
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Rediseño visual y de experiencia de usuario (sin cambios funcionales ni de backend)

## Prompt utilizado (extracto)

```text
Bloque 6.1 — Rediseño visual del frontend
El frontend está funcional, validado y publicado en el repositorio. Ahora necesitamos elevar
considerablemente su calidad visual y experiencia de usuario.

1. Referencias visuales: ia/referencias-visuales/01-login.png, 02-catalogo.png,
   03-detalle-producto.png. Utilizarlas como referencia estética para transformar el frontend
   existente en una aplicación SaaS empresarial moderna, inspirada en los colores de
   El Salvador. No reconstruir el proyecto desde cero.
2. Sistema de diseño centralizado: azul marino #0F2454, azul principal #0047AB, azul activo
   #2563EB, fondo #F5F7FA, blanco, semánticos; tipografía Geist; iconografía consistente;
   microinteracciones; responsivo; accesible. Evitar apariencia de plantilla genérica.
3. Pantallas: login dividido, layout con sidebar azul marino colapsable, catálogo con
   indicadores reales, tabla moderna, UPC monoespaciado, tooltips, detalle con breadcrumbs,
   copiar UPC y auditoría, formularios de alta/edición, componentes transversales.
4. Restricciones: las imágenes son referencias estéticas, no especificaciones. No incorporar
   fotografías ficticias, escudos oficiales, datos inventados, historiales inexistentes,
   recuperación de contraseña, notificaciones ficticias, botones sin función ni módulos
   inexistentes. No implementar la importación CSV. Mantener intactos BFF, JWT, cookies
   HttpOnly, Server Actions, protección de rutas, roles, contratos, reglas y validaciones.
   No modificar el backend.
5. Validaciones: typecheck, ESLint, build, autenticación, CRUD admin, restricciones manager,
   búsqueda y paginación, formularios, responsivo, sin regresiones. Revisión visual en el
   navegador contra los servidores reales. No reportar pruebas no ejecutadas.
6. Registrar en ia/prompts/07-redesign-ui.md. No realizar commits, staging ni push.
```

## Referencias analizadas

Los archivos del repositorio tienen nombres distintos a los indicados en el prompt:
`ia/referencias-visuales/login.png`, `catálogo.png` y `detalle.png`. Se analizaron los tres.

| Referencia | Se tomó | Se descartó (y por qué) |
|---|---|---|
| Login | Diseño dividido, panel azul con geometría de triángulos, marca con código de barras, barra de acento, campos con icono, mostrar/ocultar contraseña | Escudo nacional y edificio histórico (símbolos oficiales); enlace "¿Olvidaste tu contraseña?" (no implementado) |
| Catálogo | Sidebar azul marino con marca, encabezado con acción principal, tarjetas de indicadores, tabla limpia con acciones en iconos, paginación numerada, avatar con iniciales y rol | Fotografías de productos (no existen), búsqueda global por nombre (la API solo filtra por UPC exacto), filtros de estado y exportación, campana de notificaciones, "Importar CSV" y "Configuración" (módulos inexistentes o del bloque siguiente), indicadores "Válido/Rechazado" (no existen en el modelo) |
| Detalle | Breadcrumbs, UPC destacado con botón de copiar, insignia "No verificable" con ayuda, chips de categoría/subcategoría, paneles "Información" y "Verificación del UPC", auditoría en línea de tiempo, acciones Editar/Eliminar con contorno | Foto del producto, "Dígito verificador" (ver decisiones), eventos "Consulta" y contador de registros (la API solo guarda alta y última modificación), menús "Inicio", "Categorías", "Auditoría" (inexistentes) |

## Decisiones de diseño

| Decisión | Alternativas evaluadas | Justificación |
|---|---|---|
| Mantener CSS Modules + tokens CSS y reescribir los tokens | Tailwind, librería de componentes (shadcn, MUI) | Continuidad con el bloque 6, cero dependencias de UI y control total de la identidad; el cambio es visual, no de arquitectura |
| Fuente Geist con el paquete `geist` (next/font/local) | `next/font/google`, fuentes del sistema | Única dependencia nueva. Los archivos viajan con `npm install`, el build no depende de Google Fonts y no hay peticiones externas en tiempo de ejecución |
| Iconografía SVG propia ampliada (≈45 iconos, trazo 1.75) | lucide-react | Evita una dependencia; un solo estilo coherente; los iconos existentes ya eran propios |
| Marca propia (marco de escaneo + barras) | Escudo o bandera oficial | El prompt prohíbe símbolos oficiales; la referencia a El Salvador se expresa con los azules, la geometría y una franja azul-blanco-azul en la sidebar |
| Indicadores: productos, categorías, subcategorías, UPC no verificables | Indicadores de la referencia (válidos/advertencias/rechazados) | Son los únicos datos reales disponibles sin cambiar la API: `X-Total-Count`, `/categories`, `/categories/:c/subcategories` y `upcPrecisionLoss` |
| Indicadores en `<Suspense>` con skeleton propio; si fallan, se ocultan | Bloquear la página hasta tenerlos | La tabla aparece sin esperar a las consultas de agregados y un fallo de los indicadores no impide usar el catálogo |
| Código de barras UPC-A generado a partir de los 12 dígitos (solo UPC verificables) | Imagen ilustrativa; no mostrar nada | Representa el dato real sin fotografías ficticias. Para UPC no verificables **no** se dibuja: un código de barras escaneable con dígitos perdidos comprometería la integridad del UPC; se muestra un mosaico de advertencia |
| No mostrar "dígito verificador" | Calcular la validez del dígito de control UPC-A | El backend acepta cualquier código de 12 dígitos (regla de negocio vigente); marcar como inválidos códigos que el sistema acepta generaría alarmas falsas. El panel muestra formato y precisión, que sí son reglas del sistema |
| Auditoría como línea de tiempo con 2 hitos reales | Historial de eventos como en la referencia | La API conserva únicamente alta y última modificación; inventar eventos está prohibido |
| Sidebar colapsable con preferencia en cookie no sensible `ui-sidebar` | `localStorage` | La cookie la lee el servidor y el primer render ya llega en el estado correcto, sin parpadeo ni desajuste de hidratación. No contiene datos de sesión y es independiente de la cookie HttpOnly del JWT |
| Tableta: sidebar compacta (72 px) automática; móvil: cajón con fondo y cierre por Escape/navegación | Ocultarla siempre por debajo de cierto ancho | Mejor aprovechamiento del espacio sin perder la navegación |
| Menú de usuario con la Popover API nativa (`popover`/`popoverTarget`) | Componente con estado y listeners propios | Cierre con Escape y clic exterior nativos, accesible y sin JavaScript adicional |
| Tooltips solo con CSS (hover y `:focus-within`) que complementan el `aria-label` | Atributo `title`; librería de tooltips | `title` no aparece con teclado ni es consistente; el nombre accesible sigue en `aria-label` y el tooltip es solo visual |
| Categoría como chip sólido azul y subcategoría como chip con contorno | Texto plano en ambas columnas | Jerarquía distinguible a simple vista, como pide el prompt |
| Se conservan todas las columnas; alta y modificación muestran fecha **y usuario** | Reducir columnas como en la referencia | El prompt prohíbe eliminar campos; además se aprovecha el espacio para mostrar la autoría |
| La auditoría del formulario pasa de campos deshabilitados a una lista de solo lectura en panel lateral | Mantener `<input readonly>` | Se lee mejor y deja más claro que no es editable; el contenido es el mismo |
| Diálogo de confirmación, notificaciones, estados vacíos, 404, error y acceso restringido con el mismo lenguaje visual | — | Coherencia transversal |

## Cambios realizados

**Creados**

| Archivo | Propósito |
|---|---|
| `components/layout/AppFrame.tsx` | Armazón cliente: sidebar (colapsable, compacta, cajón móvil), cabecera, menú de usuario y cierre de sesión |
| `components/ui/BrandMark.tsx` | Marca de Catálogo UPC (SVG) |
| `components/products/CatalogStats.tsx` | Indicadores reales y su skeleton |
| `components/products/CopyButton.tsx` | Copiar UPC con confirmación visual y anunciada |
| `components/products/UpcBarcode.tsx` | Código de barras UPC-A generado de los dígitos |
| `components/products/catalog.module.css`, `states.module.css` | Estilos del catálogo y de estados vacíos/error |
| `lib/ui-preferences.ts` | Nombre de la cookie de preferencia de la sidebar |
| `ia/capturas-rediseno/*.png` | 18 capturas del resultado |

**Modificados:** `app/globals.css` (tokens), `app/layout.tsx` (Geist), `app/(app)/layout.tsx`,
login (`page.tsx`, `LoginForm.tsx`, `login.module.css`), listado, detalle, alta, edición,
`loading.tsx`, `not-found.tsx` y `error.tsx` (raíz y autenticado), `PageHeader` (breadcrumbs),
`Notice`, `Button` (variantes `dangerOutline` y `lg`), `Field` (`ControlIcon`, marca de opcional),
`Panel` (icono), `feedback` (tonos, `Tooltip`), `ConfirmDialog`, `Icon`, `ProductTable`,
`ProductForm` (solo la presentación; la lógica de validación y envío es idéntica),
`UpcSearch`, `Pagination`, `PrecisionBadge`, `AuditPanel`, `DeleteProductButton`, `Forbidden`,
`EmptyState`, `lib/format.ts` (`userInitials`), `lib/server/catalog.ts` (`getCatalogStats`),
`frontend/README.md`, `package.json` (`geist`).

**Eliminados:** `components/layout/AppHeader.tsx`, `NavLink.tsx` (sustituidos por `AppFrame`)
y `components/products/products.module.css` (sustituido por `catalog.module.css`).

**Sin cambios:** backend, Server Actions (`actions.ts`), `proxy.ts`, sesión, DAL, cliente de
API, validación compartida y tipos.

## Problemas detectados durante la validación y soluciones

| Problema | Solución |
|---|---|
| Los tooltips de la tabla quedaban recortados por el contenedor con `overflow-x: auto` | Desbordamiento visible en escritorio; desplazamiento horizontal solo entre 761 y 1279 px (en móvil la tabla se convierte en tarjetas) |
| Tooltip de "Eliminar" envolvía también el `<dialog>` (aparecía con el foco dentro del diálogo) | El tooltip se movió dentro de `DeleteProductButton`, solo alrededor del botón |
| Móvil: el usuario de auditoría caía en otra fila y los chips se estiraban | Fecha y usuario agrupados en un contenedor; `justify-self: start` en las celdas tipo tarjeta |
| Placeholder monoespaciado truncado en la búsqueda móvil | Placeholder más corto y en fuente sans |
| Triángulo decorativo del login superpuesto al logotipo | Grupo geométrico reducido |
| Las capturas `fullPage` mostraban la sidebar recortada | Artefacto de la transición de ancho mientras Playwright redimensiona; verificado con un viewport alto (la sidebar mide 256 px y se ve completa). Las capturas finales amplían el viewport en lugar de usar `fullPage` |
| Una ejecución de la prueba concatenó la descripción del producto 35 (`"Queso Crema 200gQueso Crema 200g (editado)"`) | Playwright escribió en el textarea antes de que React hidratara la página. Se restauró el valor original mediante la API (`PUT /products/35`, UPC sin cambios: la advertencia de precisión se conservó) y la prueba ahora espera la hidratación y verifica el valor antes de guardar |
| Login bloqueado (429) al repetir la suite | Es el rate limiting de la API (5 intentos/min por IP), comportamiento esperado; se espaciaron las ejecuciones |

## Resultados de validación

Ejecutados el 2026-12-01 contra los servidores reales (NestJS en :3000 y build de producción
de Next.js en :3002, Chrome headless mediante `playwright-core` instalado fuera del proyecto).

- `npm run typecheck`: sin errores.
- `npm run lint`: sin errores ni advertencias.
- `npm run build`: compilación de producción correcta (7 rutas).
- Suite de interfaz: **93/94 verificaciones superadas**. La única marcada como fallida es
  "sin errores en la consola": Chrome registra el estado HTTP 404 de
  `/ruta-que-no-existe`, la ruta inexistente que la prueba visita a propósito para validar la
  página 404. Es la respuesta correcta, no un error de la aplicación.
- Cubre: login (vacío, credenciales inválidas, mostrar/ocultar contraseña, sin recuperación de
  contraseña), cookie HttpOnly y JWT inaccesible, sidebar y estado activo, avatar e iniciales,
  indicadores (111 / 5 / 17 / 1, coinciden con la API), 20 filas y paginación, columnas
  conservadas, UPC monoespaciado y con cero inicial, tooltips, indicador de UPC no verificable
  (solo el Id 35), búsqueda válida, inválida y sin resultados, página fuera de rango, detalle
  con breadcrumbs, copiar UPC, código de barras solo para UPC verificables, alta con validación
  de cliente, selector dependiente, UPC duplicado (anticipado y 409), alta, edición conservando
  la advertencia de precisión, eliminación con confirmación (Escape cancela), sidebar contraída
  y persistente, menú de usuario (Escape), logout, manager sin acciones y con acceso restringido,
  sesión expirada, 404 global, tableta 1024 px y móvil 390 px sin desbordamiento horizontal,
  cajón móvil.
- Revisión visual de las capturas a 1440, 1024 y 390 px.

## Limitaciones identificadas

- `getCatalogStats` recorre el catálogo completo y una petición de subcategorías por
  categoría: correcto para 111 productos y 5 categorías, pero para volúmenes grandes conviene
  un endpoint de agregados en la API (fuera del alcance: no se modificó el backend).
- Los nombres de categoría y subcategoría son `null` en el CSV de origen, así que la interfaz
  muestra solo los códigos.
- La búsqueda sigue siendo por UPC exacto (contrato vigente); la búsqueda por nombre de la
  referencia requeriría cambiar la API.
- Las pruebas de edición modificaron la auditoría del producto 35 (`modifiedBy` =
  `admin@prueba.local`, `updatedDate` del 2026-12-01). La descripción se restauró; para recuperar
  la auditoría original basta con recargar la base de desarrollo.
- El servidor `next start` del puerto 3001 lo inició una sesión anterior y sigue en ejecución.
  El nuevo build sobrescribió el `.next` que usa, así que debe reiniciarse para servir la
  versión rediseñada.

## Dependencias incorporadas

| Paquete | Versión | Justificación |
|---|---|---|
| `geist` | ^1.9.2 | Fuente Geist (solicitada) servida localmente con `next/font/local`; sin peticiones externas ni dependencia de red en el build |

> Las dos últimas limitaciones (auditoría del Id 35 y servidor en :3001) quedaron resueltas en
> el bloque 6.2; ver más abajo.

---

# Bloque 6.2 — Ajustes finales de UI y UX

**Fecha:** 2026-12-01

## Prompt utilizado (extracto)

```text
El rediseño general queda aprobado como base. [...] corregir problemas de distribución,
densidad visual y desbordamiento. No realizar otro rediseño completo.
1. Login: 100dvh (fallback 100vh), sin scroll en escritorio incluso con mensajes, formulario
   centrado de ~400 px, inputs de 44–48 px, panel izquierdo simplificado, scroll natural en
   móvil, sin overflow hidden que oculte contenido.
2. Diálogo de eliminación: scroll horizontal y texto cortado. 440–480 px, centrado, texto que
   se ajuste, corregir la causa (min-width, white-space, overflow-wrap, flex), conservar foco
   y teclado, probar con nombres largos y móvil.
3. Layout: sidebar 220–240 px, header 60–64 px, rol sin redundancia, menos sombras/degradados.
4. Catálogo: franja única de métricas, encabezado/buscador y filas más compactos.
5. Detalle: código de barras menor, copiar junto al UPC, sin repeticiones, auditoría como 4
   campos (no historial), diferenciar precisión y dígito verificador, sin códigos de barras
   para UPC con precisión comprometida o dígito inválido, todo visible sin scroll.
6. Formularios compactos, categoría/subcategoría en una fila, acciones sin superposición.
7. Sin cambios de backend, contratos, auth, Server Actions, reglas ni dependencias. No
   modificar registros originales en pruebas. Sin staging/commits/push.
8. typecheck, lint, build; 1440x900, 1366x768, 1024x768, 390x844; prueba de consola que
   distinga el 404 esperado; una sola instancia en :3001.
+ "corrige todas las modales, no solo la de eliminar".
```

## Causa raíz del desbordamiento del diálogo

El `<dialog>` se renderizaba **dentro de la celda de acciones de la tabla**, que tiene
`white-space: nowrap` y `text-align: right`. Aunque el diálogo modal se pinta en la capa
superior (*top layer*), las propiedades heredables de CSS siguen la jerarquía del DOM: el
texto heredaba `nowrap` (no se ajustaba → scroll horizontal y texto cortado) y la
alineación a la derecha.

**Corrección (desde la causa):**
- `ConfirmDialog` se monta con un portal en `document.body` solo mientras está abierto, así
  que ya no hereda nada del lugar donde se invoca. Al cerrarse devuelve el foco al elemento
  que lo abrió, que antes gestionaba el navegador y que ahora hay que restaurar porque el nodo
  se desmonta.
- Reinicio explícito de propiedades heredables en la base del diálogo (`white-space: normal`,
  `text-align: left`, tamaño de fuente), ancho `min(460px, 100vw − 32px)`, `max-height` con
  desplazamiento vertical interno, rejilla `40px | minmax(0, 1fr)` con `min-width: 0` y
  `overflow-wrap: anywhere` en título y descripción. El UPC se mantiene en una sola pieza.
- En móvil (≤ 480 px) el icono pasa encima, el texto ocupa todo el ancho y los botones se
  apilan a ancho completo.
- **Otras ventanas emergentes:** solo existen otras dos. El menú de usuario (Popover API)
  tiene ahora ancho acotado, `white-space: normal`, ajuste del nombre largo y desbordamiento
  verificado. El cajón móvil se verificó con Escape y navegación. Toda confirmación futura
  hereda la misma base.

## Correcciones realizadas

| Área | Cambio |
|---|---|
| Login | `min-height: 100vh` + `100dvh`; formulario de 400 px centrado en ambos ejes; título 26 px, logotipo 44 px, inputs y botón de 46 px; panel izquierdo reducido a marca, lema y geometría, sin la lista de características. Sin `overflow: hidden` sobre contenido: la geometría queda detrás del panel (`isolation` + `z-index`) y se recorta con su propio `viewBox`; en móvil se oculta y la página se desplaza con naturalidad |
| Layout | Sidebar de 232 px (contraída 68 px), header de 60 px (56 px en móvil), paddings de 20–24 px. Rol mostrado una sola vez (bajo el nombre del usuario); eliminados el chip de rol y la tarjeta de acceso de la sidebar. Sin degradados ni sombras de brillo en el enlace activo, la marca, el avatar ni los botones primarios y de peligro |
| Componentes base | Botones de 38 px (32 px pequeño, 44 px grande), controles de 40 px, textarea mínimo de 64 px, cabeceras de panel de 12 × 16 px |
| Catálogo | Indicadores en una franja única con separadores (≈ 62 px; 2×2 en móvil), mismos valores reales. Encabezado de 24 px, buscador sin línea de ayuda visible (sigue accesible para lectores de pantalla mediante `aria-describedby`), filas de ≈ 47 px. Todas las columnas, acciones, permisos y la paginación se conservan |
| Detalle | Una sola tarjeta: código de barras de 150 × 92 px, UPC con el botón de copiar en la misma línea, clasificación e identificador una sola vez (la descripción solo aparece en el título). Sección "Integridad del código" con tres comprobaciones separadas: **formato**, **precisión de origen** y **dígito verificador** (`Válido` / `No coincide` / `No evaluable`). Aviso explícito de que no se confirma el registro ante GS1. Auditoría con 4 campos simples, sin línea de tiempo |
| Código de barras | Solo se genera si la precisión es completa **y** el dígito verificador coincide. `UpcBarcode` también lo rechaza por sí mismo (defensa en profundidad) |
| Formularios | Una sola tarjeta "Datos del producto" con grupos de identificación (UPC y descripción en la misma fila) y clasificación (categoría y subcategoría en la misma fila). Textarea de 2 líneas, acciones en el pie de la tarjeta (no fijas, sin superposición) y auditoría compacta en el lateral (4 columnas en tableta) |

### Dígito verificador: decisión revisada

En el bloque 6.1 se descartó mostrarlo porque la API acepta cualquier código de 12 dígitos.
El bloque 6.2 lo pide explícitamente para diferenciar integridad de precisión. Se calcula en
el Front (`lib/upc.ts`) solo con fines informativos y **no cambia ninguna regla de negocio**.
En el CSV original, 109 de 111 códigos tienen un dígito verificador válido. Las excepciones son
el Id 35 (precisión comprometida, así que el dígito es "No evaluable") y el Id 44 (código
completo cuyo dígito no coincide). Ninguno de los dos muestra código de barras.

## Validación (2026-12-01)

Contra los servidores reales: API en :3000 y una única instancia de producción de Next.js en
:3001 (ver "Procesos").

- `npm run typecheck`: sin errores. `npm run lint`: sin errores. `npm run build`: correcto.
- Suite de interfaz (`ui-test-62.js`, Chrome headless): **91/91 verificaciones superadas** (un ajuste intermedio: la franja de indicadores medía 66 px y se redujo a 62 px).
- **Registros originales intactos:** la edición y la eliminación usan productos temporales
  (`000000000784` y `000000000791`, con nombre largo) creados y borrados por la propia prueba.
  La edición del Id 35 solo se abre, sin guardar. Al final, la prueba compara el listado
  completo de la API con una instantánea tomada antes de cualquier prueba: idéntico (111
  registros).
- **Prueba de consola:** solo se excluye el mensaje "status of 404" cuya URL es exactamente la
  ruta deliberada `/ruta-que-no-existe`. Cualquier otro error, incluido otro 404, hace fallar
  la prueba.
- Mediciones: login sin scroll a 1440x900, 1366x768 y 1024x768, también con aviso de cierre de
  sesión y error a la vez; formulario de 400 px e inputs de 46 px. Detalle del Id 35 y alta sin
  scroll a 1440x900 y 1366x768. Catálogo con 12 filas visibles sin desplazar a 1440x900 y 9 a
  1366x768. Diálogo de 460 px centrado (358 px en móvil), sin desbordamiento, desde el detalle y
  desde la fila de la tabla con un nombre largo. Foco en "Cancelar", Tab a "Eliminar producto",
  y Escape cierra y devuelve el foco.

## Restauración de datos del bloque 6.1

Las pruebas del bloque 6.1 habían modificado la auditoría del Id 35 (`modified_by` y
`updated_date`) al editar y restaurar su descripción. Como la API no permite fijar campos de
auditoría, se restauraron directamente en la base de desarrollo con los valores exactos de la
instantánea previa (`2026-04-02 18:45:00+00`, `kmartinez`), condicionando el `UPDATE` al UPC y
a la descripción originales. Hoy el registro coincide íntegramente con el CSV cargado.

## Procesos

- `:3002`: instancia iniciada en el bloque 6.1 por esta sesión. Detenida.
- `:3001`: `next start` de este mismo frontend que había lanzado una sesión anterior (se
  verificó que su proceso padre se ejecutaba en `product-catalog-upc/frontend`). Se detuvo solo
  ese PID y se reinició el build actual en :3001. No se tocó ningún otro proceso (API :3000,
  bases de datos de otros proyectos).

## Archivos modificados en el bloque 6.2

`src/app/globals.css`, `src/app/login/page.tsx`, `src/app/login/login.module.css`,
`src/app/(app)/products/page.tsx`, `src/app/(app)/products/[id]/page.tsx`,
`src/app/(app)/products/[id]/loading.tsx`, `src/components/layout/AppFrame.tsx`,
`src/components/layout/AppShell.module.css`, `src/components/layout/PageHeader.module.css`,
`src/components/ui/ConfirmDialog.tsx`, `src/components/ui/ConfirmDialog.module.css`,
`src/components/ui/Button.module.css`, `src/components/ui/Field.module.css`,
`src/components/ui/Panel.module.css`, `src/components/products/AuditPanel.tsx`,
`src/components/products/catalog.module.css`, `src/components/products/detail.module.css`,
`src/components/products/form.module.css`, `src/components/products/ProductForm.tsx`,
`src/components/products/PrecisionBadge.tsx`, `src/components/products/UpcBarcode.tsx`,
`src/components/products/UpcSearch.tsx`; nuevo: `src/lib/upc.ts`. Capturas actualizadas en
`ia/capturas-rediseno/`.
