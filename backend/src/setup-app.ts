import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { createValidationPipe } from './common/validation.pipe';
import { REQUEST_ID_HEADER, requestIdMiddleware } from './common/request-id.middleware';
import { EnvironmentVariables, parseCorsOrigins } from './config/env.validation';

/**
 * Configuración transversal de la aplicación. Se comparte entre `main.ts` y
 * las pruebas e2e para que ambas ejecuten exactamente la misma configuración.
 */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  app.use(requestIdMiddleware);
  app.use(helmet());

  // CORS restringido a una allowlist explícita (vacía = ningún origen).
  const origins = parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true }));
  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', REQUEST_ID_HEADER],
    exposedHeaders: [REQUEST_ID_HEADER, 'X-Total-Count'],
    credentials: false,
    maxAge: 600,
  });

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
