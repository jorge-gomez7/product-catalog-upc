/** Valida un id de producto recibido en la URL (entero positivo dentro de INTEGER). */
export function parseProductId(value: string): number | null {
  const id = /^\d{1,10}$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(id) && id >= 1 && id <= 2_147_483_647 ? id : null;
}
