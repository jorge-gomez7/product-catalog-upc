import { parseCsv } from './csv-parser';
import { IssueCode } from './import-issue';
import { isValidHeader, normalizeRow } from './row-normalizer';

/** Líneas reales de data/productos.csv. */
const LINES = {
  valid:
    '1,Bebida Energizante Sin Azúcar 473ml Pack 6,7.95107E+11,BEB,BEB-ENE,2025-11-26T17:03:38Z,2025-11-30T17:03:38Z,dhernandez,kmartinez,',
  elevenDigits:
    '102,Agua Mineral 1.5L,10433218194,BEB,BEB-AGU,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera,',
  letterInUpc:
    '105,Detergente Líquido 3L,32871O122691,LIM,LIM-DET,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,acastro,acastro,',
  lowercase:
    '108,Yogur Bebible Fresa 1L,2.35116E+11,lac,lac-yog,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,kmartinez,kmartinez,',
  quotedComma:
    '109,"Galletas de Avena, Pasas y Miel 300g",3.10341E+11,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera,',
  noDescription:
    '111,,2.76484E+11,SNK,SNK-NUE,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez,',
  wrongParent:
    '112,Leche Deslactosada 1L,1.66978E+11,BEB,LAC-LEC,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,dhernandez,dhernandez,',
  noCategory:
    '113,Toallas de Cocina 2 Rollos,4.51463E+11,,LIM-PAP,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,acastro,acastro,',
  noSubcategory:
    '114,Nachos Queso 200g,8.14893E+11,SNK,,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,mrivera,mrivera,',
  impossibleDate:
    '115,Pan Dulce Concha 4u,9.11718E+11,PAN,PAN-DUL,2026-02-30T10:00:00Z,2026-04-02T18:45:00Z,kmartinez,kmartinez,',
  dayFirstDate:
    '116,Croissant Mantequilla 2u,4.89638E+11,PAN,PAN-DUL,15/03/2026 10:00,2026-04-02T18:45:00Z,kmartinez,kmartinez,',
  datesOutOfOrder:
    '117,Bebida Energizante Mango 250ml,8.71332E+11,BEB,BEB-ENE,2026-06-20T10:00:00Z,2026-01-05T09:00:00Z,dhernandez,acastro,',
  unquotedComma:
    '118,Cereal Maíz Azucarado 500g, Pack 2,9.30103E+11,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez',
};

const normalize = (line: string) => normalizeRow(parseCsv(line)[0]);
const codes = (line: string) => normalize(line).issues.map((i) => i.code);

describe('isValidHeader', () => {
  it('acepta el encabezado oficial con coma final', () => {
    const header = parseCsv(
      'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy,',
    )[0];
    expect(isValidHeader(header.fields)).toBe(true);
  });

  it('rechaza columnas faltantes o desordenadas', () => {
    expect(isValidHeader(['Id', 'UpcCode', 'UpcDescription'])).toBe(false);
  });
});

describe('normalizeRow (anomalías reales del CSV)', () => {
  it('fila válida: expande el UPC y lo marca como no verificable', () => {
    const result = normalize(LINES.valid);

    expect(result.sourceId).toBe('1');
    expect(result.normalized).toMatchObject({
      upcCode: '795107000000',
      upcPrecisionLoss: true,
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-ENE',
      dateAdded: new Date('2025-11-26T17:03:38Z'),
      addedBy: 'dhernandez',
    });
    expect(codes(LINES.valid)).toEqual([IssueCode.UPC_PRECISION_LOSS]);
  });

  it('UPC de 11 dígitos: restituye el cero inicial con advertencia', () => {
    expect(normalize(LINES.elevenDigits).normalized?.upcCode).toBe('010433218194');
    expect(codes(LINES.elevenDigits)).toContain(IssueCode.UPC_LEADING_ZEROS_RESTORED);
  });

  it('UPC con letra: se rechaza sin corregir y conserva el valor original', () => {
    const result = normalize(LINES.letterInUpc);
    expect(result.normalized).toBeNull();
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: IssueCode.UPC_INVALID_FORMAT,
        originalValue: '32871O122691',
      }),
    );
  });

  it('códigos en minúsculas: se normalizan con advertencia', () => {
    const result = normalize(LINES.lowercase);
    expect(result.normalized).toMatchObject({ categoryCode: 'LAC', subCategoryCode: 'LAC-YOG' });
    expect(codes(LINES.lowercase)).toContain(IssueCode.CODE_CASE_NORMALIZED);
  });

  it('coma entre comillas: es válida y no requiere reparación', () => {
    expect(normalize(LINES.quotedComma).normalized?.upcDescription).toBe(
      'Galletas de Avena, Pasas y Miel 300g',
    );
    expect(codes(LINES.quotedComma)).not.toContain(IssueCode.ROW_STRUCTURE_REPAIRED);
  });

  it('descripción vacía: se importa como null con advertencia', () => {
    expect(normalize(LINES.noDescription).normalized?.upcDescription).toBeNull();
    expect(codes(LINES.noDescription)).toContain(IssueCode.DESCRIPTION_MISSING);
  });

  it.each([
    ['SubCategoría de otra Categoría', LINES.wrongParent, IssueCode.SUBCATEGORY_CATEGORY_MISMATCH],
    ['Categoría vacía (no se infiere)', LINES.noCategory, IssueCode.CATEGORY_REQUIRED],
    ['SubCategoría vacía', LINES.noSubcategory, IssueCode.SUBCATEGORY_REQUIRED],
    ['fecha imposible', LINES.impossibleDate, IssueCode.DATE_INVALID],
    ['modificación anterior al alta', LINES.datesOutOfOrder, IssueCode.DATES_OUT_OF_ORDER],
  ])('rechaza: %s', (_case, line, expectedCode) => {
    const result = normalize(line);
    expect(result.normalized).toBeNull();
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: expectedCode, severity: 'error' }),
    );
  });

  it('fecha dd/MM/yyyy no ambigua: se convierte a UTC con advertencia', () => {
    expect(normalize(LINES.dayFirstDate).normalized?.dateAdded).toEqual(
      new Date('2026-03-15T10:00:00Z'),
    );
    expect(codes(LINES.dayFirstDate)).toContain(IssueCode.DATE_FORMAT_NORMALIZED);
  });

  it('coma sin comillas: repara la estructura sin alterar los caracteres', () => {
    const result = normalize(LINES.unquotedComma);
    expect(result.normalized).toMatchObject({
      upcDescription: 'Cereal Maíz Azucarado 500g, Pack 2',
      upcCode: '930103000000',
      categoryCode: 'SNK',
      subCategoryCode: 'SNK-GAL',
    });
    expect(codes(LINES.unquotedComma)).toContain(IssueCode.ROW_STRUCTURE_REPAIRED);
  });

  it('rechaza columnas extra cuando la reparación no es inequívoca', () => {
    const result = normalize('1,a,b,c,BEB,BEB-ENE,2025-01-01T00:00:00Z,2025-01-01T00:00:00Z,x,y');
    expect(result.normalized).toBeNull();
    expect(codes('1,a,b,c,BEB,BEB-ENE,2025-01-01T00:00:00Z,2025-01-01T00:00:00Z,x,y')).toContain(
      IssueCode.COLUMN_COUNT_MISMATCH,
    );
  });
});
