import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import type { ErrorDetail } from './all-exceptions.filter';

function flatten(errors: ValidationError[], parent = ''): ErrorDetail[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) => ({ field, message }));
    return [...own, ...flatten(error.children ?? [], field)];
  });
}

/**
 * Validación global de entrada:
 * - whitelist + forbidNonWhitelisted: rechaza campos no declarados en el DTO
 *   (p. ej. `token`, `addedBy`), en lugar de ignorarlos silenciosamente.
 * - Errores estructurados por campo para que el Front indique qué corregir.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    exceptionFactory: (errors) =>
      new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'La solicitud contiene datos inválidos',
        details: flatten(errors),
      }),
  });
}
