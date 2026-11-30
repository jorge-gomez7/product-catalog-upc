import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from './error-response.dto';

const DESCRIPTIONS: Record<number, string> = {
  400: 'Datos de entrada inválidos',
  401: 'Token ausente, inválido o expirado',
  403: 'El rol del usuario no permite la operación',
  404: 'El recurso no existe',
  409: 'Conflicto con el estado actual (p. ej. UPC duplicado)',
  429: 'Demasiadas solicitudes',
};

/** Documenta en OpenAPI las respuestas de error con el formato uniforme. */
export const ApiErrorResponses = (...statuses: number[]) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({ status, description: DESCRIPTIONS[status], type: ErrorResponseDto }),
    ),
  );
