/** Esquema OpenAPI del formato de error uniforme de la API. */
export class ErrorDetailDto {
  /** Campo con el problema. @example upcCode */
  field!: string;
  /** Descripción del problema. @example upcCode es obligatorio */
  message!: string;
}

export class ErrorResponseDto {
  /** @example 400 */
  statusCode!: number;
  /** @example Bad Request */
  error!: string;
  /** Código estable para que los clientes identifiquen el error. @example VALIDATION_ERROR */
  code!: string;
  /** @example La solicitud contiene datos inválidos */
  message!: string;
  details?: ErrorDetailDto[];
  /** Identificador de correlación con los logs del servidor. */
  requestId?: string;
  /** @example 2026-11-30T21:42:43Z */
  timestamp!: string;
  /** @example /products */
  path!: string;
}
