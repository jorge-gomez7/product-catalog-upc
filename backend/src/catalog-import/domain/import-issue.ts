/**
 * Incidencias registradas por fila durante la importación.
 *
 * - `info`: transformación de formato sin impacto en el significado.
 * - `warning`: la fila se importa, pero requiere atención (p. ej. UPC no verificable).
 * - `error`: la fila se rechaza.
 */
export type IssueSeverity = 'info' | 'warning' | 'error';

export enum IssueCode {
  // Estructura
  ROW_STRUCTURE_REPAIRED = 'ROW_STRUCTURE_REPAIRED',
  COLUMN_COUNT_MISMATCH = 'COLUMN_COUNT_MISMATCH',
  // UPC
  UPC_REQUIRED = 'UPC_REQUIRED',
  UPC_INVALID_FORMAT = 'UPC_INVALID_FORMAT',
  UPC_PRECISION_LOSS = 'UPC_PRECISION_LOSS',
  UPC_SCIENTIFIC_NOTATION_EXPANDED = 'UPC_SCIENTIFIC_NOTATION_EXPANDED',
  UPC_LEADING_ZEROS_RESTORED = 'UPC_LEADING_ZEROS_RESTORED',
  UPC_CONFLICT = 'UPC_CONFLICT',
  // Clasificación
  CATEGORY_REQUIRED = 'CATEGORY_REQUIRED',
  SUBCATEGORY_REQUIRED = 'SUBCATEGORY_REQUIRED',
  CODE_INVALID_FORMAT = 'CODE_INVALID_FORMAT',
  CODE_CASE_NORMALIZED = 'CODE_CASE_NORMALIZED',
  SUBCATEGORY_CATEGORY_MISMATCH = 'SUBCATEGORY_CATEGORY_MISMATCH',
  // Fechas
  DATE_REQUIRED = 'DATE_REQUIRED',
  DATE_INVALID = 'DATE_INVALID',
  DATE_FORMAT_NORMALIZED = 'DATE_FORMAT_NORMALIZED',
  DATES_OUT_OF_ORDER = 'DATES_OUT_OF_ORDER',
  // Otros campos
  DESCRIPTION_MISSING = 'DESCRIPTION_MISSING',
  DESCRIPTION_TOO_LONG = 'DESCRIPTION_TOO_LONG',
  AUDIT_USER_REQUIRED = 'AUDIT_USER_REQUIRED',
  AUDIT_USER_TOO_LONG = 'AUDIT_USER_TOO_LONG',
  WHITESPACE_TRIMMED = 'WHITESPACE_TRIMMED',
  SOURCE_ID_REPEATED = 'SOURCE_ID_REPEATED',
  // Duplicados
  DUPLICATE_ROW = 'DUPLICATE_ROW',
}

export interface ImportIssue {
  code: IssueCode;
  severity: IssueSeverity;
  field?: string;
  message: string;
  originalValue?: string;
  normalizedValue?: string;
}

export const issue = (
  code: IssueCode,
  severity: IssueSeverity,
  message: string,
  extra: Partial<Omit<ImportIssue, 'code' | 'severity' | 'message'>> = {},
): ImportIssue => ({ code, severity, message, ...extra });

export const hasErrors = (issues: ImportIssue[]): boolean =>
  issues.some((i) => i.severity === 'error');

export const hasWarnings = (issues: ImportIssue[]): boolean =>
  issues.some((i) => i.severity === 'warning');
