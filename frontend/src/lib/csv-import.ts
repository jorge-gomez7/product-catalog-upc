/** Reglas y utilidades compartidas por la importación CSV (cliente y servidor de Next.js). */

/** Debe coincidir con el límite de la API (CSV_UPLOAD_MAX_BYTES). */
export const CSV_MAX_BYTES = 2 * 1024 * 1024;

export const CSV_COLUMNS = [
  "Id",
  "UpcDescription",
  "UpcCode",
  "CategoryCode",
  "SubCategoryCode",
  "DateAdded",
  "UpdatedDate",
  "AddedBy",
  "ModifiedBy",
] as const;

/** Plantilla con datos ficticios (UPC-A válidos que no corresponden a productos reales). */
export const CSV_TEMPLATE = [
  CSV_COLUMNS.join(","),
  "1,Producto de ejemplo A 500ml,000000001014,BEB,BEB-JUG,2026-01-15T14:30:00Z,2026-01-15T14:30:00Z,usuario.ejemplo,usuario.ejemplo",
  '2,"Producto de ejemplo B, pack 6",000000001021,LAC,LAC-QUE,2026-01-16T09:00:00Z,2026-02-01T10:15:00Z,usuario.ejemplo,usuario.ejemplo',
  "3,Producto de ejemplo C 1kg,000000001038,SNK,SNK-GAL,2026-01-17T08:45:00Z,2026-01-17T08:45:00Z,usuario.ejemplo,usuario.ejemplo",
  "",
].join("\n");

const sizeFormat = new Intl.NumberFormat("es", { maximumFractionDigits: 1 });

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${sizeFormat.format(bytes / 1024)} KB`;
  return `${sizeFormat.format(bytes / (1024 * 1024))} MB`;
}

/**
 * Validación inicial (orientativa) antes de enviar el archivo. La API vuelve a
 * validar tamaño, codificación, encabezado y contenido: no confía en el cliente.
 */
export function validateCsvFile(file: { name: string; size: number }): string | null {
  if (!/\.csv$/i.test(file.name)) return "Seleccione un archivo con extensión .csv.";
  if (file.size === 0) return "El archivo está vacío.";
  if (file.size > CSV_MAX_BYTES)
    return `El archivo pesa ${formatBytes(file.size)} y el máximo permitido es ${formatBytes(CSV_MAX_BYTES)}.`;
  return null;
}
