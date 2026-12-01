import { Module } from '@nestjs/common';
import { CatalogImportController } from './catalog-import.controller';
import { CatalogImportModule } from './catalog-import.module';

/**
 * Adaptador HTTP de la importación (solo lo registra la API). La CLI usa
 * CatalogImportModule directamente, sin controladores.
 */
@Module({
  imports: [CatalogImportModule],
  controllers: [CatalogImportController],
})
export class CatalogImportHttpModule {}
