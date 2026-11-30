/**
 * Interpretación de fechas del CSV. El formato oficial es ISO 8601 UTC
 * (`YYYY-MM-DDTHH:mm:ssZ`). Se acepta además `dd/MM/yyyy HH:mm` solo cuando
 * no es ambiguo (día > 12), asumiendo UTC como indica la especificación.
 */
export type DateParseResult =
  | { ok: true; value: Date; normalizedFrom?: 'dd/MM/yyyy HH:mm' }
  | { ok: false; reason: 'empty' | 'invalid' | 'ambiguous' };

const ISO_UTC = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
const DAY_FIRST = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/;

function buildUtcDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // Rechaza fechas imposibles (p. ej. 30 de febrero) que Date desbordaría.
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second;
  return valid ? date : null;
}

export function parseCsvDate(input: string): DateParseResult {
  const value = input.trim();
  if (value === '') return { ok: false, reason: 'empty' };

  const iso = ISO_UTC.exec(value);
  if (iso) {
    const [y, mo, d, h, mi, s] = iso.slice(1).map(Number);
    const date = buildUtcDate(y, mo, d, h, mi, s);
    return date ? { ok: true, value: date } : { ok: false, reason: 'invalid' };
  }

  const dayFirst = DAY_FIRST.exec(value);
  if (dayFirst) {
    const [d, mo, y, h, mi] = dayFirst.slice(1).map(Number);
    // Con día <= 12 no puede distinguirse de MM/dd: no se adivina.
    if (d <= 12) return { ok: false, reason: 'ambiguous' };
    const date = buildUtcDate(y, mo, d, h, mi, 0);
    return date
      ? { ok: true, value: date, normalizedFrom: 'dd/MM/yyyy HH:mm' }
      : { ok: false, reason: 'invalid' };
  }

  return { ok: false, reason: 'invalid' };
}
