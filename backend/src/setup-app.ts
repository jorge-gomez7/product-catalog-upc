import { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { createValidationPipe } from './common/validation.pipe';
import { requestIdMiddleware } from './common/request-id.middleware';
import { buildCorsOptions } from './config/cors';
import { EnvironmentVariables } from './config/env.validation';

/**
 * Configuración transversal de la aplicación. Se comparte entre `main.ts` y
 * las pruebas e2e para que ambas ejecuten exactamente la misma configuración.
 */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  // IP real del cliente detrás del BFF (rate limiting por usuario, no por servidor).
  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  (app as NestExpressApplication).set('trust proxy', trustProxy === 'false' ? false : trustProxy);

  app.use(requestIdMiddleware);
  app.use(helmet());

  // CORS: cualquier origen por defecto (requerimiento) o allowlist configurable.
  app.enableCors(buildCorsOptions(config.get('CORS_ORIGINS', { infer: true })));

  app.useGlobalPipes(createValidationPipe());
  app.enableShutdownHooks();

  if (config.get('SWAGGER_ENABLED', { infer: true })) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Catálogo de Productos UPC - API')
        .setDescription('API REST para la gestión del catálogo de productos UPC.')
        .setVersion('1.0.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
        .build(),
    );
    SwaggerModule.setup('docs', app, document);
  }
}
