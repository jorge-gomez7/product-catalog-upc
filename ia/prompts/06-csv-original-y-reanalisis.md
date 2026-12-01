# 06 - Restauración del CSV original y reanálisis de la importación

**Fecha:** 2026-11-30
**Herramienta:** Claude Code (Opus 5.5)
**Fase:** Corrección de datos de entrada

## Prompt utilizado (extracto)

```text
Identificamos que el archivo data/productos.csv utilizado durante la implementación fue
alterado involuntariamente al abrirlo y guardarlo mediante Excel.
El ZIP original se encuentra un nivel por encima de la raíz del repositorio:
../paquete_candidato.zip

1. Inspeccionar el contenido del ZIP original y localizar data/productos.csv.
2. Extraer únicamente ese CSV, sin abrirlo mediante Excel ni modificar su contenido.
3. Comparar ambos archivos antes de reemplazar el CSV del proyecto. Verificar sus hashes
   SHA-256 y las diferencias reales en los códigos UPC.
4. Reemplazar data/productos.csv con el archivo original extraído.
5. Reanalizar las incidencias reales del CSV original.
6. Revisar las reglas de normalización y evitar correcciones de datos sin evidencia
   suficiente.
7. Limpiar exclusivamente los datos de desarrollo de este proyecto y ejecutar nuevamente la
   importación.
8. Verificar los nuevos resultados [...]
9. Actualizar las pruebas, README y documentación de ia/ que dependan del diagnóstico
   anterior.
10. Mantener las capacidades de trazabilidad y detección de pérdida de precisión.
11. Verificar que el frontend muestre correctamente los códigos UPC.
12. Ejecutar nuevamente las pruebas unitarias y E2E.
No modificar el ZIP original. No modificar todavía el diseño visual. No realizar commits,
push, staging ni modificaciones al historial.
```

## Procedimiento

- Se listó el ZIP (sin modificarlo; su SHA-256 se verificó antes y después:
  `e27dfa29…4b1cff`) y se extrajo únicamente `data/productos.csv` con `unzip -p` a un
  directorio temporal vacío. El archivo nunca se abrió con una hoja de cálculo.
- La comparación se hizo con un script propio que analiza ambos archivos campo por campo.

## Comparación de archivos

| Característica | Alterado por Excel | Original (ZIP) |
|---|---|---|
| SHA-256 | `15f6ed7d…ec6a91` | `7166e20c…69fe49` |
| Tamaño | 13 674 bytes | 13 566 bytes |
| Fin de línea | CRLF | LF |
| Encabezado | 9 columnas + columna vacía final | 9 columnas |
| UPC distintos | — | **116** de 120 filas difieren |
| UPC en notación científica | 116 (+1 en la fila desplazada) | **1** (Id 104: `4.24E+11`) |
| UPC de 12 dígitos limpios | 0 | **115** (114 con dígito verificador UPC-A válido) |
| Otras diferencias | — | Id 118: `CategoryCode` desplazado (`9.30103E+11` → `930103105183`) |

Ejemplos: `795106933306` → `7.95107E+11`; `010433218194` (Id 102) → `10433218194`.
Excel truncó los códigos a 6 dígitos significativos y eliminó ceros iniciales. El "UPC de
11 dígitos" del Id 102 del diagnóstico anterior era un artefacto de Excel.

## Reanálisis de incidencias reales

| Id | Incidencia real en el original | Antes (CSV alterado) | Ahora |
|---|---|---|---|
| 103 | UPC de 11 dígitos (`10433218194`) | Se completaba con un cero y chocaba con 102 | **Rechazado**: no hay evidencia del dígito faltante |
| 104 | Notación científica (`4.24E+11`) | Uno de 110 | Único caso; importado con `upc_precision_loss` |
| 106 | Dígito verificador UPC-A inválido | No detectable | **Advertencia** sin corregir |
| 107 | UPC con espacios (`" 863794026546 "`) | Oculto por Excel | Recorte registrado como incidencia informativa |
| 9 / 101 | Mismo UPC real (`731135748917`) | Colisión por truncamiento | Colisión real: 101 rechazado |
| 2, 50, 105, 108, 111–118 | Sin cambios | — | Mismo tratamiento |

## Revisión de reglas de normalización

| Regla | Decisión | Justificación |
|---|---|---|
| Completar un cero inicial en UPC de 11 dígitos | **Eliminada** | Solo estaba justificada por el efecto de Excel; en el original no hay evidencia de qué dígito falta |
| Verificar dígito UPC-A | **Agregada (advertencia)** | Con datos íntegros (114/115 válidos) la verificación aporta valor; no se corrige |
| Registrar el recorte de espacios en el UPC | **Agregada (informativa)** | Toda transformación debe quedar trazada |
| Expandir notación científica con marca de precisión | Conservada | Aprobada previamente; el valor no se presenta como verificado |
| Mayúsculas, fecha `dd/MM` no ambigua, reparación de coma sin comillas | Conservadas | Cambios de formato con un único resultado posible y caracteres originales preservados |

## Resultados de la nueva importación

| Métrica | CSV alterado | CSV original |
|---|---|---|
| Importadas sin incidencias | 0 | **104** |
| Importadas con advertencias | 111 | **7** |
| Rechazadas | 8 | **8** |
| Duplicadas | 1 | **1** |
| UPC con precisión comprometida | 110 | **1** |
| Categorías / SubCategorías / Productos | 5 / 17 / 111 | 5 / 17 / 111 |

110 de 111 UPC almacenados son idénticos al archivo; el restante es el Id 104.
Segunda ejecución: lote ya importado, 0 inserciones.

## Validación

- Backend: 121 pruebas unitarias (normalizador probado con las líneas reales del CSV
  original) y 85 e2e superadas.
- Frontend: typecheck, ESLint y build; 57/57 verificaciones de interfaz contra los servidores
  reales, incluidas la visualización exacta de los UPC (12 dígitos, ceros iniciales) y la
  presencia de un único indicador de UPC no verificable.

## Decisiones pendientes para el desarrollador

- Mantener o rechazar el UPC en notación científica del Id 104 (hoy: importado y marcado).
- Exponer en la API e interfaz la advertencia de dígito verificador (hoy: solo en `import_row`).

### Resolución definitiva (posterior)

- **Id 104 (`4.24E+11`):** se conserva en el catálogo con la marca de precisión comprometida
  (`upc_precision_loss = true`).
- **Dígito verificador UPC-A:** se muestra en el detalle del producto como indicador
  informativo (bloques 6.1–6.2, ver [07](07-redesign-ui.md)), sin modificar las reglas de
  aceptación del backend.
