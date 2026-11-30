/**
 * Carga inicial del catálogo y de los usuarios de prueba.
 *
 *   npm run db:load [-- <ruta-al-csv>]
 *
 * Ruta por defecto: CATALOG_CSV_PATH o ../data/productos.csv (relativa a backend/).
 * Este archivo es solo un adaptador de entrada: lee el archivo y delega en
 * CatalogImportService, que no conoce el sistema de archivos ni la consola.
 */
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { CatalogImportError } from '../catalog-import/catalog-import.errors';
import { CatalogImportService } from '../catalog-import/catalog-import.service';
import { CatalogImportSummary } from '../catalog-import/catalog-import.types';
import { EnvironmentVariables } from '../config/env.validation';
import { UserRole } from '../generated/prisma/enums';
import { UsersService } from '../users/users.service';
import { CliModule } from './cli.module';

const DEFAULT_CSV_PATH = '../data/productos.csv';

function printSummary(s: CatalogImportSummary): void {
  const line = '─'.repeat(64);
  console.log(`\n${line}\nResumen de importación — lote ${s.batchId} (${s.sourceName})`);
  console.log(`SHA-256: ${s.contentSha256}`);
  if (s.alreadyImported) {
    console.log('Este contenido ya había sido importado: no se insertó ningún registro.');
  }
  console.log(line);
  console.table({
    'Filas del archivo': s.rows.total,
    'Importadas sin incidencias': s.rows.imported,
    'Importadas con advertencias': s.rows.importedWithWarnings,
    'Duplicadas (omitidas)': s.rows.duplicates,
    Rechazadas: s.rows.rejected,
    'UPC con precisión comprometida': s.rows.precisionLoss,
  });
  console.table({
    Categorías: { creadas: s.created.categories, 'total en catálogo': s.catalogTotals.categories },
    SubCategorías: {
      creadas: s.created.subcategories,
      'total en catálogo': s.catalogTotals.subcategories,
    },
    Productos: { creadas: s.created.products, 'total en catálogo': s.catalogTotals.products },
  });

  const notable = s.rowReports.filter((r) => r.status === 'REJECTED' || r.status === 'DUPLICATE');
  if (notable.length > 0) {
    console.log('Filas rechazadas o duplicadas:');
    for (const row of notable) {
      const reasons = row.issues
        .filter((i) => i.severity === 'error' || row.status === 'DUPLICATE')
        .map((i) => `${i.code}: ${i.message}`)
        .join(' | ');
      console.log(
        `  línea ${row.lineNumber} (Id ${row.sourceId ?? '-'}) ${row.status} → ${reasons}`,
      );
    }
  }
  console.log(
    'Detalle completo por fila: tabla import_row (incluye advertencias y valores originales).',
  );
}

async function seedUsers(users: UsersService, config: ConfigService<EnvironmentVariables, true>) {
  const seeds = [
    {
      username: 'admin@prueba.local',
      password: config.get('SEED_ADMIN_PASSWORD', { infer: true }),
      role: UserRole.admin,
    },
    {
      username: 'manager@prueba.local',
      password: config.get('SEED_MANAGER_PASSWORD', { infer: true }),
      role: UserRole.manager,
    },
  ];

  console.log('\nUsuarios de prueba:');
  for (const seed of seeds) {
    if (!seed.password) {
      console.log(`  ${seed.username}: omitido (contraseña no configurada en .env)`);
      continue;
    }
    const result = await users.ensureUser(seed.username, seed.password, seed.role);
    console.log(
      `  ${result.username} (${seed.role}): ${result.created ? 'creado' : 'ya existía, sin cambios'}`,
    );
  }
}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(CliModule, { logger: ['error', 'warn'] });
  try {
    const csvPath = resolve(process.argv[2] ?? process.env.CATALOG_CSV_PATH ?? DEFAULT_CSV_PATH);
    const content = await readFile(csvPath);

    const summary = await app.get(CatalogImportService).importCatalog({
      sourceName: basename(csvPath),
      content,
      triggeredBy: 'cli:db:load',
    });
    printSummary(summary);
    await seedUsers(app.get(UsersService), app.get(ConfigService));
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  if (error instanceof CatalogImportError) {
    console.error(`Importación cancelada [${error.code}]: ${error.message}`);
  } else if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
    console.error(`No se encontró el archivo CSV: ${error.message}`);
  } else {
    console.error('Error inesperado durante la carga:', error);
  }
  process.exitCode = 1;
});
