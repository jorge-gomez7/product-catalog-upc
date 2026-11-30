import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CsvRecord, parseCsv } from './csv-parser';
import { IssueCode } from './import-issue';
import { isValidHeader, normalizeRow } from './row-normalizer';

/** Registros del archivo oficial data/productos.csv (sin modificar), por número de línea. */
const records = parseCsv(
  readFileSync(join(__dirname, '..', '..', '..', '..', 'data', 'productos.csv'), 'utf8'),
);
const line = (lineNumber: number): CsvRecord => {
  const record = records.find((r) => r.lineNumber === lineNumber);
  if (!record) throw new Error(`Línea ${lineNumber} inexistente en el CSV`);
  return record;
};

const LINES = {
  clean: 2, // Id 1
  leadingZero: 24, // Id 102: 010433218194
  elevenDigits: 32, // Id 103: 10433218194
  scientific: 39, // Id 104: 4.24E+11
  letterInUpc: 45, // Id 105: 32871O122691
  badCheckDigit: 49, // Id 106: 600133890832
  paddedUpc: 54, // Id 107: " 863794026546 "
  lowercase: 62, // Id 108
  quotedComma: 67, // Id 109
  escapedQuotes: 72, // Id 110
  noDescription: 76, // Id 111
  wrongParent: 81, // Id 112
  noCategory: 86, // Id 113
  noSubcategory: 91, // Id 114
  impossibleDate: 101, // Id 115
  dayFirstDate: 106, // Id 116
  datesOutOfOrder: 111, // Id 117
  unquotedComma: 116, // Id 118
};

const normalize = (lineNumber: number) => normalizeRow(line(lineNumber));
const codes = (lineNumber: number) => normalize(lineNumber).issues.map((i) => i.code);

describe('isValidHeader', () => {
  it('acepta el encabezado oficial', () => {
    expect(isValidHeader(records[0].fields)).toBe(true);
  });

  it('tolera una columna vacía final (archivos guardados con coma final)', () => {
    expect(isValidHeader([...records[0].fields, ''])).toBe(true);
  });

  it('rechaza columnas faltantes o desordenadas', () => {
    expect(isValidHeader(['Id', 'UpcCode', 'UpcDescription'])).toBe(false);
  });
});

describe('normalizeRow (anomalías reales del CSV original)', () => {
  it('fila limpia: se importa sin incidencias', () => {
    const result = normalize(LINES.clean);

    expect(result.sourceId).toBe('1');
    expect(result.issues).toEqual([]);
    expect(result.normalized).toMatchObject({
      upcCode: '795106933306',
      upcPrecisionLoss: false,
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-ENE',
      dateAdded: new Date('2025-11-26T17:03:38Z'),
      addedBy: 'dhernandez',
    });
  });

  it('conserva los ceros iniciales del UPC (Id 102)', () => {
    expect(normalize(LINES.leadingZero).normalized?.upcCode).toBe('010433218194');
    expect(codes(LINES.leadingZero)).toEqual([]);
  });

  it('UPC de 11 dígitos: se rechaza sin completar dígitos (Id 103)', () => {
    const result = normalize(LINES.elevenDigits);
    expect(result.normalized).toBeNull();
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: IssueCode.UPC_INVALID_FORMAT,
        severity: 'error',
        originalValue: '10433218194',
      }),
    );
  });

  it('notación científica: se expande y se marca como no verificable (Id 104)', () => {
    const result = normalize(LINES.scientific);
    expect(result.normalized).toMatchObject({ upcCode: '424000000000', upcPrecisionLoss: true });
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: IssueCode.UPC_PRECISION_LOSS, originalValue: '4.24E+11' }),
    );
    // La pérdida de precisión ya invalida el código: no se agrega la advertencia de dígito verificador.
    expect(codes(LINES.scientific)).not.toContain(IssueCode.UPC_CHECK_DIGIT_INVALID);
  });

  it('UPC con letra: se rechaza sin corregir y conserva el valor original (Id 105)', () => {
    const result = normalize(LINES.letterInUpc);
    expect(result.normalized).toBeNull();
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: IssueCode.UPC_INVALID_FORMAT,
        originalValue: '32871O122691',
      }),
    );
  });

  it('dígito verificador inválido: se importa con advertencia, sin corregir (Id 106)', () => {
    const result = normalize(LINES.badCheckDigit);
    expect(result.normalized?.upcCode).toBe('600133890832');
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: IssueCode.UPC_CHECK_DIGIT_INVALID, severity: 'warning' }),
    );
  });

  it('UPC con espacios: se recortan y se registra la transformación (Id 107)', () => {
    const result = normalize(LINES.paddedUpc);
    expect(result.normalized?.upcCode).toBe('863794026546');
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: IssueCode.WHITESPACE_TRIMMED,
        severity: 'info',
        originalValue: ' 863794026546 ',
      }),
    );
  });

  it('códigos en minúsculas: se normalizan con advertencia (Id 108)', () => {
    const result = normalize(LINES.lowercase);
    expect(result.normalized).toMatchObject({ categoryCode: 'LAC', subCategoryCode: 'LAC-YOG' });
    expect(codes(LINES.lowercase)).toContain(IssueCode.CODE_CASE_NORMALIZED);
  });

  it('comas y comillas escapadas entre comillas son válidas (Id 109, 110)', () => {
    expect(normalize(LINES.quotedComma).normalized?.upcDescription).toBe(
      'Galletas de Avena, Pasas y Miel 300g',
    );
    expect(normalize(LINES.escapedQuotes).normalized?.upcDescription).toBe(
      'Agua "Premium" Alcalina 600ml',
    );
    expect(codes(LINES.quotedComma)).toEqual([]);
  });

  it('descripción vacía: se importa como null con advertencia (Id 111)', () => {
    expect(normalize(LINES.noDescription).normalized?.upcDescription).toBeNull();
    expect(codes(LINES.noDescription)).toContain(IssueCode.DESCRIPTION_MISSING);
  });

  it.each([
    [
      'SubCategoría de otra Categoría (Id 112)',
      LINES.wrongParent,
      IssueCode.SUBCATEGORY_CATEGORY_MISMATCH,
    ],
    ['Categoría vacía, no se infiere (Id 113)', LINES.noCategory, IssueCode.CATEGORY_REQUIRED],
    ['SubCategoría vacía (Id 114)', LINES.noSubcategory, IssueCode.SUBCATEGORY_REQUIRED],
    ['fecha imposible (Id 115)', LINES.impossibleDate, IssueCode.DATE_INVALID],
    ['modificación anterior al alta (Id 117)', LINES.datesOutOfOrder, IssueCode.DATES_OUT_OF_ORDER],
  ])('rechaza: %s', (_case, lineNumber, expectedCode) => {
    const result = normalize(lineNumber);
    expect(result.normalized).toBeNull();
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: expectedCode, severity: 'error' }),
    );
  });

  it('fecha dd/MM/yyyy no ambigua: se convierte a UTC con advertencia (Id 116)', () => {
    expect(normalize(LINES.dayFirstDate).normalized?.dateAdded).toEqual(
      new Date('2026-03-15T10:00:00Z'),
    );
    expect(codes(LINES.dayFirstDate)).toContain(IssueCode.DATE_FORMAT_NORMALIZED);
  });

  it('coma sin comillas: repara la estructura sin alterar los caracteres (Id 118)', () => {
    const result = normalize(LINES.unquotedComma);
    expect(line(LINES.unquotedComma).fields).toHaveLength(10);
    expect(result.normalized).toMatchObject({
      upcDescription: 'Cereal Maíz Azucarado 500g, Pack 2',
      upcCode: '930103105183',
      categoryCode: 'SNK',
      subCategoryCode: 'SNK-GAL',
    });
    expect(codes(LINES.unquotedComma)).toContain(IssueCode.ROW_STRUCTURE_REPAIRED);
  });

  it('rechaza columnas extra cuando la reparación no es inequívoca', () => {
    const [record] = parseCsv('1,a,b,c,BEB,BEB-ENE,2025-01-01T00:00:00Z,2025-01-01T00:00:00Z,x,y');
    const result = normalizeRow(record);
    expect(result.normalized).toBeNull();
    expect(result.issues.map((i) => i.code)).toContain(IssueCode.COLUMN_COUNT_MISMATCH);
  });
});
