import { CsvSyntaxError, parseCsv } from './csv-parser';

describe('parseCsv', () => {
  it('separa campos y conserva el texto original de cada registro (CRLF)', () => {
    const records = parseCsv('a,b,c,\r\n1,2,3,\r\n');

    expect(records).toHaveLength(2);
    expect(records[1]).toEqual({
      lineNumber: 2,
      raw: '1,2,3,',
      fields: ['1', '2', '3', ''],
      hadQuotedFields: false,
    });
  });

  it('respeta comas dentro de campos entrecomillados', () => {
    const [record] = parseCsv('109,"Galletas de Avena, Pasas y Miel 300g",3.10341E+11');

    expect(record.fields[1]).toBe('Galletas de Avena, Pasas y Miel 300g');
    expect(record.hadQuotedFields).toBe(true);
  });

  it('interpreta comillas escapadas ("")', () => {
    const [record] = parseCsv('110,"Agua ""Premium"" Alcalina 600ml",5.25534E+11');

    expect(record.fields[1]).toBe('Agua "Premium" Alcalina 600ml');
  });

  it('admite saltos de línea dentro de comillas y numera por línea física', () => {
    const records = parseCsv('h1,h2\n1,"línea\nsiguiente"\n2,x\n');

    expect(records.map((r) => r.lineNumber)).toEqual([1, 2, 4]);
    expect(records[1].fields[1]).toBe('línea\nsiguiente');
  });

  it('acepta archivo sin salto de línea final e ignora líneas vacías finales', () => {
    expect(parseCsv('a,b\n1,2')).toHaveLength(2);
    expect(parseCsv('a,b\n1,2\n\n')).toHaveLength(2);
  });

  it('falla ante comillas sin cerrar', () => {
    expect(() => parseCsv('a,b\n1,"sin cerrar\n')).toThrow(CsvSyntaxError);
  });
});
