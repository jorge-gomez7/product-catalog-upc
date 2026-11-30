import { hasValidUpcCheckDigit, normalizeUpc } from './upc';

describe('normalizeUpc', () => {
  it('acepta 12 dígitos sin transformación (incluidos ceros iniciales)', () => {
    expect(normalizeUpc('010433218194')).toMatchObject({
      ok: true,
      value: '010433218194',
      precisionLoss: false,
      fromScientificNotation: false,
      whitespaceTrimmed: false,
    });
  });

  it('elimina espacios alrededor del valor y lo informa (Id 107 del CSV original)', () => {
    expect(normalizeUpc(' 863794026546 ')).toMatchObject({
      ok: true,
      value: '863794026546',
      whitespaceTrimmed: true,
    });
  });

  it('expande notación científica sin punto flotante y marca pérdida de precisión (Id 104)', () => {
    expect(normalizeUpc('4.24E+11')).toMatchObject({
      ok: true,
      value: '424000000000',
      precisionLoss: true,
      fromScientificNotation: true,
      significantDigits: 3,
    });
  });

  it('no marca pérdida si la mantisa conserva los 12 dígitos', () => {
    expect(normalizeUpc('7.95106933306E+11')).toMatchObject({
      ok: true,
      value: '795106933306',
      precisionLoss: false,
      fromScientificNotation: true,
    });
  });

  it('no completa dígitos faltantes: 11 dígitos se rechaza (Id 103)', () => {
    expect(normalizeUpc('10433218194')).toEqual({
      ok: false,
      reason: 'invalid-length',
      digits: 11,
    });
  });

  it.each([
    ['letra O en lugar de cero (Id 105)', '32871O122691'],
    ['notación científica no entera', '1.23456789012345E+11'],
    ['guiones', '0123-4567-8905'],
    ['negativo', '-12345678901'],
  ])('rechaza sin corregir: %s', (_case, value) => {
    expect(normalizeUpc(value)).toEqual({ ok: false, reason: 'invalid-format' });
  });

  it.each([
    ['13 dígitos', '1234567890123', 13],
    ['10 dígitos', '1234567890', 10],
    ['notación científica de 13 dígitos', '7.95107E+12', 13],
  ])('rechaza por longitud: %s', (_case, value, digits) => {
    expect(normalizeUpc(value)).toEqual({ ok: false, reason: 'invalid-length', digits });
  });

  it('distingue el valor vacío', () => {
    expect(normalizeUpc('  ')).toEqual({ ok: false, reason: 'empty' });
  });
});

describe('hasValidUpcCheckDigit', () => {
  it.each(['795106933306', '010433218194', '036000291452'])('acepta %s', (upc) => {
    expect(hasValidUpcCheckDigit(upc)).toBe(true);
  });

  it.each([
    ['dígito verificador incorrecto (Id 106 del CSV original)', '600133890832'],
    ['longitud distinta de 12', '12345678901'],
    ['no numérico', '03600029145X'],
  ])('rechaza: %s', (_case, upc) => {
    expect(hasValidUpcCheckDigit(upc)).toBe(false);
  });
});
