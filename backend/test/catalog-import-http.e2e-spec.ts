import { INestApplication } from '@nestjs/common';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import type {
  CatalogImportPreviewDto,
  CatalogImportResultDto,
} from '../src/catalog-import/catalog-import.dto';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  ADMIN,
  createTestApp,
  errorBody,
  importOfficialCsv,
  loginAs,
  MANAGER,
  readOfficialCsv,
  resetDatabase,
  seedUsers,
} from './support/test-app';

const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const DATES = '2026-05-01T10:00:00Z,2026-05-02T10:00:00Z,qa,qa';

/** Completa un UPC-A válido a partir de 11 dígitos (calcula el dígito verificador). */
function upc(prefix11: string): string {
  const digits = [...prefix11].map(Number);
  const sum = digits.reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return `${prefix11}${(10 - (sum % 10)) % 10}`;
}

const csv = (...lines: string[]) => Buffer.from([HEADER, ...lines].join('\n'));
const sha256 = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');

describe('Importación gráfica de CSV (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken: string;
  let managerToken: string;

  const preview = (token: string, content: Buffer, name = 'catalogo.csv') =>
    request(app.getHttpServer())
      .post('/catalog-imports/preview')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', content, { filename: name, contentType: 'text/csv' });

  const confirm = (token: string, content: Buffer, expectedSha256: string, name = 'catalogo.csv') =>
    request(app.getHttpServer())
      .post('/catalog-imports')
      .set('Authorization', `Bearer ${token}`)
      .field('expectedSha256', expectedSha256)
      .attach('file', content, { filename: name, contentType: 'text/csv' });

  const snapshot = async () => ({
    products: await prisma.product.count(),
    batches: await prisma.importBatch.count(),
    rows: await prisma.importRow.count(),
    categories: await prisma.category.count(),
  });

  const officialLine2 = () => readOfficialCsv().toString('utf8').split('\n')[1];

  // Archivo mixto: alta válida con ceros iniciales, notación científica, UPC inválido,
  // duplicado interno, UPC existente en PostgreSQL y fila ya importada en otro lote.
  const NEW_UPC = upc('00012345678');
  const mixed = () =>
    csv(
      `9001,Producto con ceros iniciales,${NEW_UPC},BEB,BEB-JUG,${DATES}`,
      `9002,Producto en notación científica,4.25E+11,BEB,BEB-JUG,${DATES}`,
      `9003,UPC inválido,12345,BEB,BEB-JUG,${DATES}`,
      `9001,Producto con ceros iniciales,${NEW_UPC},BEB,BEB-JUG,${DATES}`,
      `9005,Choca con PostgreSQL,795106933306,BEB,BEB-ENE,${DATES}`,
      officialLine2(),
    );

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(app);
    await seedUsers(app);
    await importOfficialCsv(app);
    adminToken = await loginAs(app, ADMIN);
    managerToken = await loginAs(app, MANAGER);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Control de acceso', () => {
    it('401 sin token', async () => {
      await request(app.getHttpServer())
        .post('/catalog-imports/preview')
        .attach('file', mixed(), 'x.csv')
        .expect(401);
    });

    it('403 para el manager en previsualización y confirmación, sin cambios en la BD', async () => {
      const before = await snapshot();
      await preview(managerToken, mixed()).expect(403);
      await confirm(managerToken, mixed(), sha256(mixed())).expect(403);
      expect(await snapshot()).toEqual(before);
    });
  });

  describe('Validación del archivo', () => {
    it('400 sin archivo', async () => {
      const res = await request(app.getHttpServer())
        .post('/catalog-imports/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);
      expect(errorBody(res).code).toBe('FILE_REQUIRED');
    });

    it.each([
      ['archivo vacío', Buffer.alloc(0), 'EMPTY_FILE'],
      ['solo encabezado', Buffer.from(HEADER), 'EMPTY_FILE'],
      ['encabezados incorrectos', Buffer.from('codigo,nombre\n1,2'), 'INVALID_HEADER'],
      [
        'contenido binario con extensión .csv',
        Buffer.from([0x49, 0x64, 0x00, 0x01]),
        'INVALID_ENCODING',
      ],
      ['codificación no UTF-8', Buffer.from([0x49, 0x64, 0xff, 0xfe]), 'INVALID_ENCODING'],
    ])('400: %s', async (_case, content, code) => {
      const res = await preview(adminToken, content).expect(400);
      expect(errorBody(res).code).toBe(code);
    });

    it('413 si el archivo supera 2 MB', async () => {
      const big = Buffer.concat([Buffer.from(`${HEADER}\n`), Buffer.alloc(2 * 1024 * 1024, 'a')]);
      const res = await preview(adminToken, big).expect(413);
      expect(errorBody(res).message).toContain('2 MB');
    });

    it('valida por contenido, no por extensión ni MIME', async () => {
      await request(app.getHttpServer())
        .post('/catalog-imports/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', mixed(), { filename: 'datos.txt', contentType: 'application/octet-stream' })
        .expect(200);
    });
  });

  describe('Previsualización', () => {
    it('analiza el archivo sin modificar la base de datos', async () => {
      const before = await snapshot();
      const res = await preview(adminToken, mixed()).expect(200);
      const body = res.body as CatalogImportPreviewDto;

      expect(await snapshot()).toEqual(before);
      expect(body.contentSha256).toBe(sha256(mixed()));
      expect(body.existingBatchId).toBeNull();
      expect(body.rows).toEqual({
        total: 6,
        imported: 1,
        importedWithWarnings: 1,
        duplicates: 2,
        rejected: 2,
        precisionLoss: 1,
      });
      expect(body.wouldCreate).toEqual({ categories: 0, subcategories: 0, products: 2 });

      const byLine = Object.fromEntries(body.rowReports.map((r) => [r.lineNumber, r]));
      expect(byLine[2]).toMatchObject({ upcCode: NEW_UPC, status: 'IMPORTED' }); // ceros iniciales
      expect(byLine[3]).toMatchObject({
        upcCode: '425000000000',
        status: 'IMPORTED_WITH_WARNINGS',
      });
      expect(byLine[3].issues.map((i) => i.code)).toContain('UPC_PRECISION_LOSS');
      expect(byLine[4]).toMatchObject({ upcCode: '12345', status: 'REJECTED' });
      expect(byLine[5].status).toBe('DUPLICATE'); // duplicado dentro del archivo
      expect(byLine[6].issues.map((i) => i.code)).toContain('UPC_CONFLICT'); // existe en PostgreSQL
      expect(byLine[7].status).toBe('DUPLICATE'); // fila ya importada en otro lote
    });
  });

  describe('Confirmación', () => {
    it('409 si el archivo no coincide con el previsualizado', async () => {
      const before = await snapshot();
      const res = await confirm(adminToken, mixed(), sha256(Buffer.from('otro'))).expect(409);
      expect(errorBody(res).code).toBe('PREVIEW_MISMATCH');
      expect(await snapshot()).toEqual(before);
    });

    it('400 si falta el hash de la previsualización', async () => {
      await request(app.getHttpServer())
        .post('/catalog-imports')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', mixed(), 'catalogo.csv')
        .expect(400);
    });

    it('importa con trazabilidad y registra al usuario que la ejecutó', async () => {
      const res = await confirm(adminToken, mixed(), sha256(mixed())).expect(200);
      const body = res.body as CatalogImportResultDto;

      expect(body.alreadyImported).toBe(false);
      expect(body.created.products).toBe(2);
      expect(body.rows).toMatchObject({
        imported: 1,
        importedWithWarnings: 1,
        duplicates: 2,
        rejected: 2,
      });

      const batch = await prisma.importBatch.findUniqueOrThrow({ where: { id: body.batchId } });
      expect(batch.triggeredBy).toBe(ADMIN.username);
      expect(batch.sourceName).toBe('catalogo.csv');
      expect(await prisma.importRow.count({ where: { batchId: body.batchId } })).toBe(6);

      const leadingZeros = await prisma.product.findUniqueOrThrow({ where: { upcCode: NEW_UPC } });
      expect(leadingZeros.upcCode).toMatch(/^000/);
      const scientific = await prisma.product.findUniqueOrThrow({
        where: { upcCode: '425000000000' },
      });
      expect(scientific.upcPrecisionLoss).toBe(true);
    });

    it('es idempotente: el mismo archivo no se importa dos veces', async () => {
      const before = await snapshot();
      const previewRes = await preview(adminToken, mixed()).expect(200);
      expect((previewRes.body as CatalogImportPreviewDto).existingBatchId).not.toBeNull();

      const res = await confirm(adminToken, mixed(), sha256(mixed()), 'otro-nombre.csv').expect(
        200,
      );
      expect((res.body as CatalogImportResultDto).alreadyImported).toBe(true);
      expect(await snapshot()).toEqual(before);
    });

    it('archivos distintos con el mismo nombre son lotes distintos', async () => {
      const other = csv(`9101,Otro producto,${upc('00098765432')},LAC,LAC-QUE,${DATES}`);
      const first = (await confirm(adminToken, mixed(), sha256(mixed())).expect(200))
        .body as CatalogImportResultDto;
      const second = (await confirm(adminToken, other, sha256(other)).expect(200))
        .body as CatalogImportResultDto;

      expect(second.batchId).not.toBe(first.batchId);
      expect(second.created.products).toBe(1);
    });

    it('revalida al confirmar: un cambio en el catálogo tras la previsualización se respeta', async () => {
      const contested = upc('00055555555');
      const content = csv(`9201,Producto disputado,${contested},BEB,BEB-JUG,${DATES}`);

      const previewBody = (await preview(adminToken, content).expect(200))
        .body as CatalogImportPreviewDto;
      expect(previewBody.rows.imported).toBe(1);

      // Otro administrador registra el mismo UPC antes de la confirmación.
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ upcCode: contested, categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' })
        .expect(201);

      const result = (await confirm(adminToken, content, previewBody.contentSha256).expect(200))
        .body as CatalogImportResultDto;
      expect(result.rows).toMatchObject({ imported: 0, rejected: 1 });
      expect(result.created.products).toBe(0);
      expect(result.rowReports[0].issues.map((i) => i.code)).toContain('UPC_CONFLICT');
      expect(await prisma.product.count({ where: { upcCode: contested } })).toBe(1);
    });
  });
});
