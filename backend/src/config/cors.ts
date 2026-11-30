import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { REQUEST_ID_HEADER } from '../common/request-id.middleware';

/**
 * Opciones CORS a partir de CORS_ORIGINS (ya validado):
 * - `*`: cualquier origen (requerimiento original; valor predeterminado).
 * - Lista separada por comas: allowlist para despliegues restringidos.
 * - Vacío: ningún origen.
 *
 * `credentials` es siempre false: la API se autentica con `Authorization: Bearer`,
 * no con cookies, por lo que un origen arbitrario no puede usar la sesión de nadie.
 */
export function buildCorsOptions(corsOrigins: string): CorsOptions {
  const origins = corsOrigins.split(',').filter((origin) => origin.length > 0);
  const origin = corsOrigins === '*' ? '*' : origins.length > 0 ? origins : false;

  return {
    origin,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', REQUEST_ID_HEADER],
    exposedHeaders: [REQUEST_ID_HEADER, 'X-Total-Count'],
    credentials: false,
    maxAge: 600,
  };
}
