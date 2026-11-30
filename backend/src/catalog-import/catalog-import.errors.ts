export type CatalogImportErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'TOO_MANY_ROWS'
  | 'INVALID_ENCODING'
  | 'INVALID_CSV'
  | 'INVALID_HEADER';

/**
 * Error que invalida el archivo completo (a diferencia de las incidencias por
 * fila). Cada adaptador de entrada lo traduce a su canal: la CLI a un mensaje y
 * código de salida, un futuro endpoint a una respuesta 400.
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
