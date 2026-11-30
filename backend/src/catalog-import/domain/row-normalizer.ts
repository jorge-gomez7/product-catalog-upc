import { CsvRecord } from './csv-parser';
import { parseCsvDate } from './dates';
import { hasErrors, ImportIssue, issue, IssueCode } from './import-issue';
import { hasValidUpcCheckDigit, normalizeUpc } from './upc';

/** Columnas oficiales del archivo, en orden. */
export const EXPECTED_COLUMNS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

const COLUMN_COUNT = EXPECTED_COLUMNS.length;
const DESCRIPTION_MAX = 255;
const AUDIT_USER_MAX = 100;
const CATEGORY_CODE = /^[A-Z0-9]{1,10}$/;
const SUBCATEGORY_CODE = /^(?=.{1,20}$)[A-Z0-9]+(-[A-Z0-9]+)*$/;

export interface NormalizedRow {
  upcCode: string;
  upcPrecisionLoss: boolean;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export interface RowNormalizationResult {
  sourceId: string | null;
  normalized: NormalizedRow | null;
  issues: ImportIssue[];
}

/**
 * Valida que el encabezado coincida con las columnas oficiales. Se toleran
 * columnas vacías al final (el archivo original termina cada línea con coma).
 */
export function isValidHeader(fields: string[]): boolean {
  const trimmed = dropTrailingEmpty(fields.map((f) => f.trim()));
  return (
    trimmed.length === COLUMN_COUNT && EXPECTED_COLUMNS.every((name, i) => trimmed[i] === name)
  );
}

function dropTrailingEmpty(fields: string[]): string[] {
  const result = [...fields];
  while (result.length > COLUMN_COUNT && result[result.length - 1].trim() === '') result.pop();
  return result;
}

/**
 * Corrige el desplazamiento de columnas causado por una coma sin comillas en la
 * descripción. Solo se aplica si hay exactamente un campo extra, el registro no
 * usa comillas y el resultado es inequívoco: el campo desplazado a la posición
 * del UPC es un UPC válido y el que ocupaba su lugar no lo es. La descripción
 * reparada contiene exactamente los mismos caracteres de la línea original.
 */
function alignColumns(record: CsvRecord, issues: ImportIssue[]): string[] | null {
  const fields = dropTrailingEmpty(record.fields);
  if (fields.length === COLUMN_COUNT) return fields;

  const canRepair =
    fields.length === COLUMN_COUNT + 1 &&
    !record.hadQuotedFields &&
    !normalizeUpc(fields[2]).ok &&
    normalizeUpc(fields[3]).ok;

  if (canRepair) {
    const description = `${fields[1]},${fields[2]}`;
    issues.push(
      issue(
        IssueCode.ROW_STRUCTURE_REPAIRED,
        'warning',
        'La descripción contenía una coma sin comillas que desplazaba las columnas; se unieron los dos fragmentos',
        {
          field: 'UpcDescription',
          originalValue: `${fields[1]} | ${fields[2]}`,
          normalizedValue: description,
        },
      ),
    );
    return [fields[0], description, ...fields.slice(3)];
  }

  issues.push(
    issue(
      IssueCode.COLUMN_COUNT_MISMATCH,
      'error',
      `Se esperaban ${COLUMN_COUNT} columnas y se encontraron ${fields.length}`,
    ),
  );
  return null;
}

function trimmed(value: string, field: string, issues: ImportIssue[]): string {
  const result = value.trim();
  if (result !== value) {
    issues.push(
      issue(IssueCode.WHITESPACE_TRIMMED, 'info', 'Se eliminaron espacios al inicio o final', {
        field,
        originalValue: value,
        normalizedValue: result,
      }),
    );
  }
  return result;
}

function normalizeCode(
  raw: string,
  field: 'CategoryCode' | 'SubCategoryCode',
  pattern: RegExp,
  issues: ImportIssue[],
): string | null {
  const value = trimmed(raw, field, issues);
  if (value === '') {
    const code =
      field === 'CategoryCode' ? IssueCode.CATEGORY_REQUIRED : IssueCode.SUBCATEGORY_REQUIRED;
    issues.push(issue(code, 'error', `${field} es obligatorio`, { field }));
    return null;
  }

  const upper = value.toUpperCase();
  if (!pattern.test(upper)) {
    issues.push(
      issue(IssueCode.CODE_INVALID_FORMAT, 'error', `${field} tiene un formato inválido`, {
        field,
        originalValue: raw,
      }),
    );
    return null;
  }
  if (upper !== value) {
    issues.push(
      issue(IssueCode.CODE_CASE_NORMALIZED, 'warning', `${field} se normalizó a mayúsculas`, {
        field,
        originalValue: value,
        normalizedValue: upper,
      }),
    );
  }
  return upper;
}

function normalizeDate(raw: string, field: string, issues: ImportIssue[]): Date | null {
  const result = parseCsvDate(raw);
  if (result.ok) {
    if (result.normalizedFrom) {
      issues.push(
        issue(
          IssueCode.DATE_FORMAT_NORMALIZED,
          'warning',
          `Fecha en formato ${result.normalizedFrom} convertida a ISO 8601 (se asume UTC)`,
          { field, originalValue: raw, normalizedValue: result.value.toISOString() },
        ),
      );
    }
    return result.value;
  }

  const messages = {
    empty: [IssueCode.DATE_REQUIRED, `${field} es obligatoria`],
    invalid: [IssueCode.DATE_INVALID, `${field} no es una fecha válida`],
    ambiguous: [IssueCode.DATE_INVALID, `${field} es ambigua (no se distingue día y mes)`],
  } as const;
  const [code, message] = messages[result.reason];
  issues.push(issue(code, 'error', message, { field, originalValue: raw }));
  return null;
}

function normalizeAuditUser(raw: string, field: string, issues: ImportIssue[]): string | null {
  const value = trimmed(raw, field, issues);
  if (value === '') {
    issues.push(
      issue(IssueCode.AUDIT_USER_REQUIRED, 'error', `${field} es obligatorio`, { field }),
    );
    return null;
  }
  if (value.length > AUDIT_USER_MAX) {
    issues.push(
      issue(
        IssueCode.AUDIT_USER_TOO_LONG,
        'error',
        `${field} supera ${AUDIT_USER_MAX} caracteres`,
        {
          field,
        },
      ),
    );
    return null;
  }
  return value;
}

/**
 * Normaliza y valida un registro de forma aislada (sin consultar la base de
 * datos). Las validaciones que dependen de otras filas o del catálogo existente
 * (UPC duplicado, jerarquía ya registrada) las realiza el servicio de importación.
 */
export function normalizeRow(record: CsvRecord): RowNormalizationResult {
  const issues: ImportIssue[] = [];
  const fields = alignColumns(record, issues);
  const sourceId = (record.fields[0] ?? '').trim() || null;

  if (!fields) return { sourceId, normalized: null, issues };

  const [
    ,
    rawDescription,
    rawUpc,
    rawCategory,
    rawSubcategory,
    rawAdded,
    rawUpdated,
    rawAddedBy,
    rawModifiedBy,
  ] = fields;

  // Descripción (opcional según las reglas de negocio)
  const description = rawDescription.trim();
  let upcDescription: string | null = description;
  if (description === '') {
    upcDescription = null;
    issues.push(
      issue(IssueCode.DESCRIPTION_MISSING, 'warning', 'El producto no tiene descripción', {
        field: 'UpcDescription',
      }),
    );
  } else if (description.length > DESCRIPTION_MAX) {
    issues.push(
      issue(
        IssueCode.DESCRIPTION_TOO_LONG,
        'error',
        `UpcDescription supera ${DESCRIPTION_MAX} caracteres`,
        { field: 'UpcDescription' },
      ),
    );
  }

  // UPC
  const upc = normalizeUpc(rawUpc);
  if (!upc.ok) {
    const messages = {
      empty: 'UpcCode es obligatorio',
      'invalid-length': `UpcCode tiene ${upc.digits} dígitos y se esperaban 12; no se completan dígitos sin evidencia`,
      'invalid-format':
        'UpcCode no es un código numérico de 12 dígitos; no se corrige su contenido',
    } as const;
    issues.push(
      issue(
        upc.reason === 'empty' ? IssueCode.UPC_REQUIRED : IssueCode.UPC_INVALID_FORMAT,
        'error',
        messages[upc.reason],
        { field: 'UpcCode', ...(upc.reason === 'empty' ? {} : { originalValue: rawUpc }) },
      ),
    );
  } else {
    if (upc.whitespaceTrimmed) {
      issues.push(
        issue(IssueCode.WHITESPACE_TRIMMED, 'info', 'Se eliminaron espacios alrededor del UPC', {
          field: 'UpcCode',
          originalValue: rawUpc,
          normalizedValue: upc.value,
        }),
      );
    }
    if (upc.precisionLoss) {
      issues.push(
        issue(
          IssueCode.UPC_PRECISION_LOSS,
          'warning',
          `UPC en notación científica con ${upc.significantDigits} dígitos significativos: los dígitos finales no son verificables`,
          { field: 'UpcCode', originalValue: rawUpc, normalizedValue: upc.value },
        ),
      );
    } else {
      if (upc.fromScientificNotation) {
        issues.push(
          issue(
            IssueCode.UPC_SCIENTIFIC_NOTATION_EXPANDED,
            'info',
            'UPC en notación científica expandido sin pérdida de dígitos',
            { field: 'UpcCode', originalValue: rawUpc, normalizedValue: upc.value },
          ),
        );
      }
      if (!hasValidUpcCheckDigit(upc.value)) {
        issues.push(
          issue(
            IssueCode.UPC_CHECK_DIGIT_INVALID,
            'warning',
            'El dígito verificador UPC-A no coincide: posible error de captura (no se corrige)',
            { field: 'UpcCode', originalValue: rawUpc },
          ),
        );
      }
    }
  }

  // Clasificación
  const categoryCode = normalizeCode(rawCategory, 'CategoryCode', CATEGORY_CODE, issues);
  const subCategoryCode = normalizeCode(
    rawSubcategory,
    'SubCategoryCode',
    SUBCATEGORY_CODE,
    issues,
  );
  if (categoryCode && subCategoryCode && !subCategoryCode.startsWith(`${categoryCode}-`)) {
    issues.push(
      issue(
        IssueCode.SUBCATEGORY_CATEGORY_MISMATCH,
        'error',
        `La SubCategoría ${subCategoryCode} no pertenece a la Categoría ${categoryCode}`,
        { field: 'SubCategoryCode' },
      ),
    );
  }

  // Fechas
  const dateAdded = normalizeDate(rawAdded, 'DateAdded', issues);
  const updatedDate = normalizeDate(rawUpdated, 'UpdatedDate', issues);
  if (dateAdded && updatedDate && updatedDate < dateAdded) {
    issues.push(
      issue(IssueCode.DATES_OUT_OF_ORDER, 'error', 'UpdatedDate es anterior a DateAdded', {
        field: 'UpdatedDate',
        originalValue: `${rawAdded} > ${rawUpdated}`,
      }),
    );
  }

  // Auditoría
  const addedBy = normalizeAuditUser(rawAddedBy, 'AddedBy', issues);
  const modifiedBy = normalizeAuditUser(rawModifiedBy, 'ModifiedBy', issues);

  if (hasErrors(issues) || !upc.ok || !categoryCode || !subCategoryCode) {
    return { sourceId, normalized: null, issues };
  }

  return {
    sourceId,
    issues,
    normalized: {
      upcCode: upc.value,
      upcPrecisionLoss: upc.precisionLoss,
      upcDescription,
      categoryCode,
      subCategoryCode,
      dateAdded: dateAdded!,
      updatedDate: updatedDate!,
      addedBy: addedBy!,
      modifiedBy: modifiedBy!,
    },
  };
}
