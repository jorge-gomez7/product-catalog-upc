/**
 * Normalización del UPC proveniente del CSV.
 *
 * Solo se interpretan representaciones de FORMATO con un único resultado posible:
 * - Espacios alrededor del valor: se eliminan (los dígitos no cambian).
 * - Notación científica (`4.24E+11`): se expande con aritmética de texto (sin
 *   punto flotante). Si la mantisa tiene menos de 12 dígitos significativos, los
 *   dígitos finales son desconocidos y el resultado se marca como pérdida de
 *   precisión: NO es un identificador original verificado.
 *
 * No se completan dígitos faltantes (p. ej. un código de 11 dígitos): no hay
 * evidencia de cuál es el dígito perdido. Cualquier otro caso se rechaza.
 */
export const UPC_LENGTH = 12;

export type UpcNormalization =
  | {
      ok: true;
      value: string;
      precisionLoss: boolean;
      fromScientificNotation: boolean;
      whitespaceTrimmed: boolean;
      significantDigits: number;
    }
  | { ok: false; reason: 'empty' | 'invalid-length' | 'invalid-format'; digits?: number };

const PLAIN_DIGITS = /^\d+$/;
const SCIENTIFIC = /^(\d)(?:\.(\d+))?E\+?(\d{1,2})$/i;

export function normalizeUpc(input: string): UpcNormalization {
  const value = input.trim();
  if (value === '') return { ok: false, reason: 'empty' };

  let digits: string;
  let fromScientificNotation = false;
  let significantDigits: number;

  const scientific = SCIENTIFIC.exec(value);
  if (scientific) {
    const [, intPart, fraction = '', exponentText] = scientific;
    const exponent = Number(exponentText);
    // Un entero exige que la parte fraccionaria no supere el exponente.
    if (fraction.length > exponent) return { ok: false, reason: 'invalid-format' };
    digits = intPart + fraction + '0'.repeat(exponent - fraction.length);
    significantDigits = (intPart + fraction).replace(/0+$/, '').length;
    fromScientificNotation = true;
  } else if (PLAIN_DIGITS.test(value)) {
    digits = value;
    significantDigits = value.length;
  } else {
    return { ok: false, reason: 'invalid-format' };
  }

  if (digits.length !== UPC_LENGTH) {
    return { ok: false, reason: 'invalid-length', digits: digits.length };
  }

  return {
    ok: true,
    value: digits,
    precisionLoss: fromScientificNotation && significantDigits < UPC_LENGTH,
    fromScientificNotation,
    whitespaceTrimmed: value !== input,
    significantDigits,
  };
}

/**
 * Dígito verificador UPC-A (posiciones impares × 3 + pares × 1, módulo 10).
 * Se usa solo para advertir: un dígito inválido indica un posible error de
 * captura, pero no hay evidencia suficiente para corregirlo.
 */
export function hasValidUpcCheckDigit(upc: string): boolean {
  if (!/^\d{12}$/.test(upc)) return false;
  const digits = [...upc].map(Number);
  const sum = digits.slice(0, 11).reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === digits[11];
}
