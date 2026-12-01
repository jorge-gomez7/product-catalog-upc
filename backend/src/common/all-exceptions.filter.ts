import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client';
import { toIsoUtc } from './iso-date';
import type { RequestWithId } from './request-id.middleware';

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ErrorResponseBody {
  statusCode: number;
  error: string;
  code: string;
  message: string;
  details?: ErrorDetail[];
  requestId?: string;
  timestamp: string;
  path: string;
}

interface NormalizedError {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetail[];
}

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  405: 'METHOD_NOT_ALLOWED',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
};

/**
 * Formato de error uniforme para toda la API.
 *
 * Los errores inesperados devuelven un mensaje genérico y el `requestId`;
 * el detalle técnico (stack, SQL) solo se registra en el log del servidor.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<RequestWithId>();
    const res = http.getResponse<Response>();

    const normalized = this.normalize(exception);
    // req.path excluye la query string: evita reflejar o registrar datos sensibles.
    const path = req.path;

    if (normalized.status >= 500) {
      this.logger.error(
        `[${req.requestId}] ${req.method} ${path} -> ${normalized.status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(
        `[${req.requestId}] ${req.method} ${path} -> ${normalized.status} ${normalized.code}`,
      );
    }

    const body: ErrorResponseBody = {
      statusCode: normalized.status,
      error: STATUS_CODES[normalized.status] ?? 'Error',
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details ? { details: normalized.details } : {}),
      requestId: req.requestId,
      timestamp: toIsoUtc(new Date()),
      path,
    };

    res.status(normalized.status).json(body);
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      // Red de seguridad: los servicios deben traducir estos casos con mensajes
      // de dominio; aquí se evita que terminen como 500.
      if (exception.code === 'P2002') {
        return { status: 409, code: 'CONFLICT', message: 'El recurso ya existe' };
      }
      if (exception.code === 'P2025') {
        return { status: 404, code: 'NOT_FOUND', message: 'El recurso no existe' };
      }
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un error inesperado. Comparta el requestId con soporte para su revisión.',
    };
  }

  private fromHttpException(exception: HttpException): NormalizedError {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const fallbackCode = DEFAULT_CODES[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'ERROR');

    if (typeof response === 'string') {
      return { status, code: fallbackCode, message: response };
    }

    // multer responde en inglés ("File too large"); se uniforma el mensaje del límite de carga.
    if (status === 413 && /too large/i.test(exception.message)) {
      return {
        status,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'El archivo supera el tamaño máximo permitido (2 MB)',
      };
    }

    // Ruta inexistente: Express genera "Cannot GET /ruta?query", que reflejaría
    // la query string (potencialmente con datos sensibles) en la respuesta.
    if (status === 404 && /^Cannot [A-Z]+ /.test(exception.message)) {
      return { status, code: 'ROUTE_NOT_FOUND', message: 'La ruta solicitada no existe' };
    }

    const payload = response as {
      code?: unknown;
      message?: unknown;
      details?: unknown;
    };

    const message = Array.isArray(payload.message)
      ? payload.message.join('; ')
      : typeof payload.message === 'string'
        ? payload.message
        : exception.message;

    return {
      status,
      code: typeof payload.code === 'string' ? payload.code : fallbackCode,
      // Nunca exponer mensajes internos de errores 5xx lanzados como HttpException.
      message: status >= 500 ? 'Ocurrió un error inesperado.' : message,
      details: Array.isArray(payload.details) ? (payload.details as ErrorDetail[]) : undefined,
    };
  }
}
