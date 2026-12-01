export type CatalogImportErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'TOO_MANY_ROWS'
  | 'INVALID_ENCODING'
  | 'INVALID_CSV'
  | 'INVALID_HEADER'
  | 'CATALOG_CONFLICT';

/**
 * Error que invalida el archivo completo (a diferencia de las incidencias por
 * fila). Cada adaptador de entrada lo traduce a su canal: la CLI a un mensaje y
 * código de salida; el endpoint de administración a 400, 413 o 409 (CATALOG_CONFLICT).
 */
export class CatalogImportError extends Error {
  constructor(
    readonly code: CatalogImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'CatalogImportError';
  }
}
