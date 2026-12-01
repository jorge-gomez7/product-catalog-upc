import type { ImportIssue } from './domain/import-issue';

/**
 * Origen de una importación, independiente del mecanismo de entrada (CLI,
 * futuro endpoint de carga para administradores, pruebas).
 */
export interface CatalogImportSource {
  /** Nombre informativo del origen (p. ej. nombre del archivo). No es identidad. */
  sourceName: string;
  /** Contenido binario del archivo CSV (UTF-8). */
  content: Buffer;
  /** Responsable de la ejecución (p. ej. `cli` o el usuario administrador). */
  triggeredBy: string;
}

export type ImportRowOutcome = 'IMPORTED' | 'IMPORTED_WITH_WARNINGS' | 'DUPLICATE' | 'REJECTED';

export interface ImportRowReport {
  lineNumber: number;
  sourceId: string | null;
  /** UPC normalizado (o el texto original si la fila no pudo normalizarse). */
  upcCode: string | null;
  description: string | null;
  status: ImportRowOutcome;
  issues: ImportIssue[];
}

export interface CatalogImportSummary {
  batchId: number;
  sourceName: string;
  contentSha256: string;
  /** true si este mismo contenido ya había sido importado (no se insertó nada). */
  alreadyImported: boolean;
  rows: {
    total: number;
    imported: number;
    importedWithWarnings: number;
    duplicates: number;
    rejected: number;
    precisionLoss: number;
  };
  created: { categories: number; subcategories: number; products: number };
  /** Totales existentes en el catálogo al finalizar. */
  catalogTotals: { categories: number; subcategories: number; products: number };
  /** Filas con incidencias (advertencias, duplicados o rechazos). */
  rowReports: ImportRowReport[];
}

/**
 * Resultado de analizar un archivo sin modificar la base de datos. Se calcula con
 * la misma lógica que la importación definitiva (modo simulación).
 */
export interface CatalogImportPreview {
  sourceName: string;
  contentSha256: string;
  byteSize: number;
  /** Lote existente con el mismo contenido (confirmar no insertaría nada). */
  existingBatchId: number | null;
  rows: CatalogImportSummary['rows'];
  /** Elementos que se crearían al confirmar con el estado actual del catálogo. */
  wouldCreate: CatalogImportSummary['created'];
  /** Todas las filas del archivo con su resultado previsto. */
  rowReports: ImportRowReport[];
}

export interface CatalogImportOptions {
  /** Tamaño máximo aceptado del archivo en bytes (protección ante abuso). */
  maxBytes: number;
  /** Cantidad máxima de registros de datos. */
  maxRows: number;
}
