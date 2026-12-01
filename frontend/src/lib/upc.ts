/**
 * Análisis informativo de un código UPC-A en el Front. No altera reglas de negocio:
 * la API acepta cualquier código de 12 dígitos; aquí solo se distingue
 * formato, precisión de origen y validez del dígito verificador.
 */

/** Dígito verificador UPC-A: posiciones impares ×3 + pares ×1 sobre los 11 primeros dígitos. */
export function upcCheckDigit(upc: string): number | null {
  if (!/^\d{12}$/.test(upc)) return null;
  const sum = [...upc.slice(0, 11)].reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

export type CheckDigitStatus = "valid" | "invalid" | "unknown";

export interface UpcIntegrity {
  /** 12 dígitos numéricos (siempre cierto para datos aceptados por la API). */
  formatOk: boolean;
  /** Los dígitos se perdieron al importar desde notación científica. */
  precisionLost: boolean;
  /** "unknown" si la precisión está comprometida: el cálculo no sería significativo. */
  checkDigit: CheckDigitStatus;
  /** Solo se representa como código de barras un UPC completo con dígito válido. */
  barcodeAllowed: boolean;
}

export function analyzeUpc(upc: string, precisionLost: boolean): UpcIntegrity {
  const formatOk = /^\d{12}$/.test(upc);
  const expected = upcCheckDigit(upc);
  const checkDigit: CheckDigitStatus =
    !formatOk || precisionLost ? "unknown" : expected === Number(upc[11]) ? "valid" : "invalid";
  return { formatOk, precisionLost, checkDigit, barcodeAllowed: checkDigit === "valid" };
}
