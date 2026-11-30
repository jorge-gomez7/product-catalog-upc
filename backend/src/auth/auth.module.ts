import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { durationToSeconds } from '../config/duration';
import { EnvironmentVariables } from '../config/env.validation';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';

type Config = ConfigService<EnvironmentVariables, true>;

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: Config) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: durationToSeconds(config.get('JWT_EXPIRES_IN', { infer: true })),
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: Config) => ({
        throttlers: [
          {
            // Nombre 'default': emite las cabeceras estándar (Retry-After, X-RateLimit-*).
            name: 'default',
            ttl: config.get('LOGIN_RATE_TTL_SECONDS', { infer: true }) * 1000,
            limit: config.get('LOGIN_RATE_LIMIT', { infer: true }),
          },
        ],
        errorMessage: 'Demasiados intentos de inicio de sesión; intente nuevamente más tarde',
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // Orden de ejecución: primero autenticación (deny-by-default), luego rol.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
