import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CatalogImportModule } from '../catalog-import/catalog-import.module';
import { validateEnv } from '../config/env.validation';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from '../users/users.module';

/** Contexto mínimo para comandos de consola: sin servidor HTTP ni controladores. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    PrismaModule,
    CatalogImportModule,
    UsersModule,
  ],
})
export class CliModule {}
