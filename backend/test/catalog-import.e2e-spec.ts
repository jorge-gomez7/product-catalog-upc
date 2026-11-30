import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types';
import { CatalogImportError } from '../src/catalog-import/catalog-import.errors';
import { CatalogImportService } from '../src/catalog-import/catalog-import.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { PasswordService } from '../src/users/password.service';
import { UsersService } from '../src/users/users.service';
import { UserRole } from '../src/generated/prisma/enums';
import {
  createTestApp,
  importOfficialCsv,
  readOfficialCsv,
  resetDatabase,
} from './support/test-app';

const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy,';

describe('Importación del catálogo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let importer: CatalogImportService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    importer = app.get(CatalogImportService);
    await resetDatabase(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('importa el CSV oficial con trazabilidad de todas sus filas', async () => {
    const summary = await importOfficialCsv(app);

    expect(summary.alreadyImported).toBe(false);
    expect(summary.rows).toEqual({
      total: 120,
      imported: 104,
      importedWithWarnings: 7,
      duplicates: 1,
      rejected: 8,
      precisionLoss: 1,
    });
    expect(summary.created).toEqual({ categories: 5, subcategories: 17, products: 111 });
    expect(await prisma.importRow.count()).toBe(120);

    const rejectedIds = summary.rowReports
      .filter((r) => r.status === 'REJECTED')
      .map((r) => r.sourceId);
    expect(rejectedIds).toEqual(['101', '103', '105', '112', '113', '114', '115', '117']);
  });

  it('conserva el texto original exacto de cada fila', async () => {
    const lines = readOfficialCsv().toString('utf8').split('\n');
    const rows = await prisma.importRow.findMany({ orderBy: { lineNumber: 'asc' } });

    for (const row of rows) expect(row.rawLine).toBe(lines[row.lineNumber - 1]);

    const shifted = rows.find((r) => r.sourceId === '118');
    expect(shifted?.rawData).toHaveLength(10); // columnas originales, sin reparar
  });

  it('marca el UPC en notación científica como no verificable y preserva el valor original', async () => {
    const product = await prisma.product.findUniqueOrThrow({ where: { upcCode: '424000000000' } });
    expect(product.upcPrecisionLoss).toBe(true);

    const row = await prisma.importRow.findFirstOrThrow({ where: { productId: product.id } });
    expect((row.rawData as string[])[2]).toBe('4.24E+11');
    expect(await prisma.product.count({ where: { upcPrecisionLoss: true } })).toBe(1);
  });

  it('almacena los UPC exactamente como vienen en el archivo (incluidos ceros iniciales)', async () => {
    const rows = await prisma.importRow.findMany({
      where: { productId: { not: null } },
      include: { product: true },
    });
    const exact = rows.filter((r) => {
      const fields = r.rawData as string[];
      const original = (r.sourceId === '118' ? fields[3] : fields[2]).trim();
      return r.product?.upcCode === original;
    });
    expect(exact).toHaveLength(110); // todos salvo el de notación científica (Id 104)
    await expect(
      prisma.product.findUniqueOrThrow({ where: { upcCode: '010433218194' } }),
    ).resolves.toMatchObject({ upcPrecisionLoss: false });
  });

  it('rechaza el UPC de 11 dígitos sin completarlo y advierte el dígito verificador inválido', async () => {
    const eleven = await prisma.importRow.findFirstOrThrow({ where: { sourceId: '103' } });
    expect(eleven.status).toBe('REJECTED');
    expect(eleven.productId).toBeNull();

    const badCheck = await prisma.importRow.findFirstOrThrow({ where: { sourceId: '106' } });
    expect(badCheck.status).toBe('IMPORTED_WITH_WARNINGS');
    expect(JSON.stringify(badCheck.issues)).toContain('UPC_CHECK_DIGIT_INVALID');
  });

  it('es idempotente: el mismo contenido no se reimporta', async () => {
    const before = await prisma.product.count();
    const summary = await importOfficialCsv(app);

    expect(summary.alreadyImported).toBe(true);
    expect(summary.batchId).toBe(1);
    expect(summary.created).toEqual({ categories: 0, subcategories: 0, products: 0 });
    expect(await prisma.product.count()).toBe(before);
    expect(await prisma.importBatch.count()).toBe(1);
    expect(await prisma.importRow.count()).toBe(120);
  });

  it('identifica el lote por contenido, no por nombre: un archivo distinto con el mismo nombre es otro lote', async () => {
    const lines = readOfficialCsv().toString('utf8').split('\n');
    const content = Buffer.from(
      [
        HEADER,
        lines[1], // idéntica a una fila ya importada -> duplicada
        '900,Producto Nuevo 1kg,012345678905,BEB,BEB-JUG,2026-05-01T10:00:00Z,2026-05-02T10:00:00Z,qa,qa,',
        '901,Choca con existente,795106933306,BEB,BEB-ENE,2026-05-01T10:00:00Z,2026-05-02T10:00:00Z,qa,qa,',
      ].join('\n'),
    );

    const summary = await importer.importCatalog({
      sourceName: 'productos.csv',
      content,
      triggeredBy: 'e2e',
    });

    expect(summary.batchId).toBe(2);
    expect(summary.rows).toMatchObject({ total: 3, imported: 1, duplicates: 1, rejected: 1 });
    expect(summary.rowReports.find((r) => r.sourceId === '901')?.issues).toContainEqual(
      expect.objectContaining({ code: 'UPC_CONFLICT' }),
    );
  });

  it('no recrea productos eliminados ni duplica productos editados al cargar otra versión del archivo', async () => {
    const deleted = await prisma.product.findUniqueOrThrow({ where: { upcCode: '795106933306' } });
    await prisma.product.delete({ where: { id: deleted.id } });
    await prisma.product.update({
      where: { upcCode: '778100434956' },
      data: { upcCode: '000000000999' },
    });
    const before = await prisma.product.count();

    // Mismo contenido con un salto de línea final: otro hash, mismas filas.
    const content = Buffer.concat([readOfficialCsv(), Buffer.from('\n')]);
    const summary = await importer.importCatalog({
      sourceName: 'productos.csv',
      content,
      triggeredBy: 'e2e',
    });

    expect(summary.alreadyImported).toBe(false);
    expect(summary.created.products).toBe(0);
    expect(summary.rows.duplicates).toBe(112); // 111 ya importadas + la duplicada interna
    expect(await prisma.product.count()).toBe(before);
    // La trazabilidad del producto eliminado se conserva sin referencia.
    const orphan = await prisma.importRow.findFirstOrThrow({
      where: { batchId: 1, lineNumber: 2 },
    });
    expect(orphan.productId).toBeNull();
  });

  it.each([
    ['archivo vacío', Buffer.alloc(0), 'EMPTY_FILE'],
    ['encabezado inválido', Buffer.from('a,b,c\r\n1,2,3'), 'INVALID_HEADER'],
    ['codificación no UTF-8', Buffer.from([0x49, 0x64, 0xff, 0xfe]), 'INVALID_ENCODING'],
    ['solo encabezado', Buffer.from(HEADER), 'EMPTY_FILE'],
  ])('rechaza el archivo completo sin persistir nada: %s', async (_case, content, code) => {
    const batches = await prisma.importBatch.count();

    await expect(
      importer.importCatalog({ sourceName: 'x.csv', content, triggeredBy: 'e2e' }),
    ).rejects.toMatchObject({ name: CatalogImportError.name, code });
    expect(await prisma.importBatch.count()).toBe(batches);
  });

  it('rechaza archivos que superan el tamaño máximo', async () => {
    await expect(
      importer.importCatalog(
        { sourceName: 'x.csv', content: readOfficialCsv(), triggeredBy: 'e2e' },
        { maxBytes: 100 },
      ),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });

  it('crea los usuarios de prueba con hash Argon2id de forma idempotente', async () => {
    const users = app.get(UsersService);
    const first = await users.ensureUser('Admin@Prueba.local ', 'Admin123!', UserRole.admin);
    const second = await users.ensureUser('admin@prueba.local', 'OtraClave123', UserRole.manager);

    expect(first).toEqual({ username: 'admin@prueba.local', created: true });
    expect(second.created).toBe(false);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { username: 'admin@prueba.local' },
    });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain('Admin123!');
    expect(stored.role).toBe(UserRole.admin); // no se sobrescribió
    await expect(app.get(PasswordService).verify(stored.passwordHash, 'Admin123!')).resolves.toBe(
      true,
    );
  });
});
