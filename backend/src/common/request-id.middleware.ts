import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';

// Solo se acepta un identificador entrante con formato seguro, para evitar
// inyección de contenido arbitrario en logs y cabeceras.
const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

export interface RequestWithId extends Request {
  requestId?: string;
}

/**
 * Asigna un identificador de correlación a cada petición. Se devuelve al
 * cliente y se incluye en los errores y logs, de modo que soporte pueda
 * localizar el detalle técnico sin exponerlo en la respuesta.
 */
export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
  const incoming = req.header(REQUEST_ID_HEADER);
  const requestId = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  req.requestId = requestId;
  res.setHeader(REQUEST_ID_HEADER, requestId);
  next();
}
