import { Module } from '@nestjs/common';
import { CatalogImportService } from './catalog-import.service';

/**
 * Lógica de importación reutilizable. No expone controladores: cada mecanismo
 * de entrada (CLI hoy, endpoint de administración en el futuro) es un adaptador
 * que obtiene el contenido y delega en CatalogImportService.
 */
@Module({
  providers: [CatalogImportService],
  exports: [CatalogImportService],
})
export class CatalogImportModule {}
