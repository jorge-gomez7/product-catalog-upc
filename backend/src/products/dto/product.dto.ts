/** Representación pública de un producto. Fechas en ISO 8601 UTC sin milisegundos. */
export class ProductDto {
  /** @example 1 */
  id!: number;
  /** @example 795107000000 */
  upcCode!: string;
  /**
   * true si el UPC proviene de notación científica en el CSV original: sus
   * dígitos finales no pueden verificarse contra el identificador real.
   */
  upcPrecisionLoss!: boolean;
  /** @example Bebida Energizante Sin Azúcar 473ml Pack 6 */
  upcDescription!: string | null;
  /** @example BEB */
  categoryCode!: string;
  /** @example BEB-ENE */
  subCategoryCode!: string;
  /** @example 2025-11-26T17:03:38Z */
  dateAdded!: string;
  /** @example 2025-11-30T17:03:38Z */
  updatedDate!: string;
  /** @example dhernandez */
  addedBy!: string;
  /** @example kmartinez */
  modifiedBy!: string;
}
