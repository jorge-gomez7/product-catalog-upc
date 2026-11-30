import { normalizeUpc } from './upc';

describe('normalizeUpc', () => {
  it('acepta 12 dígitos sin transformación', () => {
    expect(normalizeUpc('012345678905')).toMatchObject({
      ok: true,
      value: '012345678905',
      precisionLoss: false,
      leadingZerosRestored: false,
    });
  });

  it('expande notación científica sin punto flotante y marca pérdida de precisión', () => {
    expect(normalizeUpc('7.95107E+11')).toMatchObject({
      ok: true,
      value: '795107000000',
      precisionLoss: true,
      fromScientificNotation: true,
      significantDigits: 6,
    });
    expect(normalizeUpc('4.24E+11')).toMatchObject({ value: '424000000000', significantDigits: 3 });
  });

  it('no marca pérdida si la mantisa conserva los 12 dígitos', () => {
    expect(normalizeUpc('7.95107123456E+11')).toMatchObject({
      ok: true,
      value: '795107123456',
      precisionLoss: false,
      fromScientificNotation: true,
    });
  });

  it('restituye un cero inicial perdido (11 dígitos)', () => {
    expect(normalizeUpc('10433218194')).toMatchObject({
      ok: true,
      value: '010433218194',
      leadingZerosRestored: true,
      precisionLoss: false,
    });
  });

  it('elimina espacios alrededor del valor', () => {
    expect(normalizeUpc(' 012345678905 ')).toMatchObject({ ok: true, value: '012345678905' });
  });

  it.each([
    ['letra O en lugar de cero', '32871O122691'],
    ['13 dígitos', '1234567890123'],
    ['10 dígitos', '1234567890'],
    ['notación científica no entera', '1.23456789012345E+11'],
    ['notación científica de magnitud distinta', '7.95107E+12'],
    ['guiones', '0123-4567-8905'],
    ['negativo', '-12345678901'],
  ])('rechaza sin corregir: %s', (_case, value) => {
    expect(normalizeUpc(value)).toEqual({ ok: false, reason: 'invalid-format' });
  });

  it('distingue el valor vacío', () => {
    expect(normalizeUpc('  ')).toEqual({ ok: false, reason: 'empty' });
  });
});
