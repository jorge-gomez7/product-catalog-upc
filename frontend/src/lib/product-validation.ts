import type { ProductFieldErrors, ProductInput } from "./types";

export const UPC_PATTERN = /^\d{12}$/;
export const DESCRIPTION_MAX = 255;

/**
 * Validación de formulario compartida por el cliente (respuesta inmediata) y
 * por las Server Actions (nunca se confía en el cliente). La API valida de nuevo
 * y es la autoridad final.
 */
export function validateProductInput(input: ProductInput): ProductFieldErrors {
  const errors: ProductFieldErrors = {};

  if (!input.upcCode) errors.upcCode = "El código UPC es obligatorio.";
  else if (!UPC_PATTERN.test(input.upcCode))
    errors.upcCode = "El código UPC debe tener exactamente 12 dígitos numéricos.";

  if (input.upcDescription.length > DESCRIPTION_MAX)
    errors.upcDescription = `La descripción no puede superar ${DESCRIPTION_MAX} caracteres.`;

  if (!input.categoryCode) errors.categoryCode = "Seleccione una categoría.";
  if (!input.subCategoryCode) errors.subCategoryCode = "Seleccione una subcategoría.";

  return errors;
}

export function normalizeProductInput(raw: Partial<Record<keyof ProductInput, unknown>>): ProductInput {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  return {
    upcCode: text(raw.upcCode),
    upcDescription: text(raw.upcDescription),
    categoryCode: text(raw.categoryCode).toUpperCase(),
    subCategoryCode: text(raw.subCategoryCode).toUpperCase(),
  };
}
