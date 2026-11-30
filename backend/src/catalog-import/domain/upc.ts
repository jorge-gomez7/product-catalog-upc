/**
 * Normalización del UPC proveniente del CSV.
 *
 * Solo se corrigen alteraciones de FORMATO introducidas por hojas de cálculo:
 * - Notación científica (`7.95107E+11`): se expande con aritmética de texto (sin
 *   punto flotante). Si la mantisa tiene menos de 12 dígitos significativos, los
 *   dígitos finales son desconocidos y el resultado se marca como pérdida de
 *   precisión: NO es un identificador original verificado.
 * - Ceros iniciales perdidos (11 dígitos): se restituye un único cero inicial.
 *
 * Cualquier otro caso (letras, longitudes distintas) se rechaza sin corregir.
 */
export const UPC_LENGTH = 12;

export type UpcNormalization =
  | {
      ok: true;
      value: string;
      precisionLoss: boolean;
      fromScientificNotation: boolean;
      leadingZerosRestored: boolean;
      significantDigits: number;
    }
  | { ok: false; reason: 'empty' | 'invalid-format' };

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

  let leadingZerosRestored = false;
  if (digits.length === UPC_LENGTH - 1) {
    digits = `0${digits}`;
    leadingZerosRestored = true;
  }

  if (digits.length !== UPC_LENGTH) return { ok: false, reason: 'invalid-format' };

  // Con notación científica, los dígitos rellenados con cero no provienen del
  // dato original salvo que la mantisa ya contenga los 12 dígitos.
  const precisionLoss =
    fromScientificNotation && significantDigits + (leadingZerosRestored ? 1 : 0) < UPC_LENGTH;

  return {
    ok: true,
    value: digits,
    precisionLoss,
    fromScientificNotation,
    leadingZerosRestored,
    significantDigits,
  };
}
