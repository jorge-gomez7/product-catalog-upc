import { Matches } from 'class-validator';
import type { IssueSeverity } from './domain/import-issue';
import type { ImportRowOutcome } from './catalog-import.types';

/** Campos de texto del formulario multipart de confirmación. */
export class ConfirmImportDto {
  /**
   * SHA-256 del archivo devuelto por la previsualización. La importación solo se
   * ejecuta si el archivo reenviado tiene exactamente ese contenido.
   * @example 7166e20c50f729b7c8cf03555314595ecd7868bce2a4fae5e12738db9669fe49
   */
  @Matches(/^[0-9a-f]{64}$/, { message: 'expectedSha256 debe ser un SHA-256 en hexadecimal' })
  expectedSha256!: string;
}

export class ImportIssueDto {
  /** @example UPC_PRECISION_LOSS */
  code!: string;
  severity!: IssueSeverity;
  field?: string;
  message!: string;
  originalValue?: string;
  normalizedValue?: string;
}

export class ImportRowReportDto {
  /** Línea física del archivo (1 = encabezado). @example 39 */
  lineNumber!: number;
  /** @example 104 */
  sourceId!: string | null;
  /** @example 424000000000 */
  upcCode!: string | null;
  description!: string | null;
  status!: ImportRowOutcome;
  issues!: ImportIssueDto[];
}

export class ImportRowCountsDto {
  total!: number;
  imported!: number;
  importedWithWarnings!: number;
  duplicates!: number;
  rejected!: number;
  precisionLoss!: number;
}

export class ImportCreatedDto {
  categories!: number;
  subcategories!: number;
  products!: number;
}

/** Previsualización: no modifica la base de datos. */
export class CatalogImportPreviewDto {
  sourceName!: string;
  contentSha256!: string;
  byteSize!: number;
  /** Lote existente con el mismo contenido; confirmar no insertaría registros. */
  existingBatchId!: number | null;
  rows!: ImportRowCountsDto;
  wouldCreate!: ImportCreatedDto;
  rowReports!: ImportRowReportDto[];
}

/** Resultado definitivo de una importación confirmada. */
export class CatalogImportResultDto {
  batchId!: number;
  sourceName!: string;
  contentSha256!: string;
  /** true si el contenido ya se había importado: no se insertó nada. */
  alreadyImported!: boolean;
  rows!: ImportRowCountsDto;
  created!: ImportCreatedDto;
  catalogTotals!: ImportCreatedDto;
  /** Filas con advertencias, duplicadas o rechazadas. */
  rowReports!: ImportRowReportDto[];
}
