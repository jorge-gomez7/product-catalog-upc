import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { CatalogImportModule } from '../../src/catalog-import/catalog-import.module';
import { CatalogImportService } from '../../src/catalog-import/catalog-import.service';
import type { ErrorResponseBody } from '../../src/common/all-exceptions.filter';
import { UserRole } from '../../src/generated/prisma/enums';
import { PrismaService } from '../../src/prisma/prisma.service';
import { UsersModule } from '../../src/users/users.module';
import { UsersService } from '../../src/users/users.service';
import { setupApp } from '../../src/setup-app';

export const CSV_PATH = join(__dirname, '..', '..', '..', 'data', 'productos.csv');
export const readOfficialCsv = (): Buffer => readFileSync(CSV_PATH);

export const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
export const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };

export const errorBody = (res: request.Response): ErrorResponseBody =>
  res.body as ErrorResponseBody;

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, CatalogImportModule, UsersModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  setupApp(app);
  await app.init();
  return app;
}

/** Vacía todas las tablas de la base de pruebas. */
export async function resetDatabase(app: INestApplication): Promise<void> {
  await app
    .get(PrismaService)
    .$executeRawUnsafe(
      'TRUNCATE import_row, import_batch, product, subcategory, category, app_user RESTART IDENTITY CASCADE',
    );
}

export async function seedUsers(app: INestApplication): Promise<void> {
  const users = app.get(UsersService);
  await users.ensureUser(ADMIN.username, ADMIN.password, UserRole.admin);
  await users.ensureUser(MANAGER.username, MANAGER.password, UserRole.manager);
}

export function importOfficialCsv(app: INestApplication) {
  return app.get(CatalogImportService).importCatalog({
    sourceName: 'productos.csv',
    content: readOfficialCsv(),
    triggeredBy: 'e2e',
  });
}

export async function loginAs(
  app: INestApplication<App>,
  credentials: { username: string; password: string },
): Promise<string> {
  const res = await request(app.getHttpServer()).post('/auth/login').send(credentials).expect(200);
  return (res.body as { accessToken: string }).accessToken;
}
