import { parseCsvDate } from './dates';

describe('parseCsvDate', () => {
  it('acepta ISO 8601 UTC', () => {
    const result = parseCsvDate('2026-01-15T14:30:00Z');
    expect(result).toEqual({ ok: true, value: new Date('2026-01-15T14:30:00Z') });
  });

  it('rechaza fechas imposibles en lugar de desbordarlas (30 de febrero)', () => {
    expect(parseCsvDate('2026-02-30T10:00:00Z')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('convierte dd/MM/yyyy HH:mm cuando no es ambiguo, asumiendo UTC', () => {
    expect(parseCsvDate('15/03/2026 10:00')).toEqual({
      ok: true,
      value: new Date('2026-03-15T10:00:00Z'),
      normalizedFrom: 'dd/MM/yyyy HH:mm',
    });
  });

  it('no adivina fechas ambiguas (día <= 12)', () => {
    expect(parseCsvDate('03/04/2026 10:00')).toEqual({ ok: false, reason: 'ambiguous' });
  });

  it.each(['2026-01-15 14:30:00', '2026-01-15T14:30:00+02:00', '2026-01-15', 'ayer'])(
    'rechaza formatos no admitidos: %s',
    (value) => {
      expect(parseCsvDate(value)).toEqual({ ok: false, reason: 'invalid' });
    },
  );

  it('distingue el valor vacío', () => {
    expect(parseCsvDate('')).toEqual({ ok: false, reason: 'empty' });
  });
});
