/** Formato de fechas de la API: ISO 8601 UTC sin milisegundos (YYYY-MM-DDTHH:mm:ssZ). */
export function toIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Instante actual truncado a segundos (precisión de las columnas TIMESTAMPTZ(0)). */
export function nowTruncatedToSeconds(): Date {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}
