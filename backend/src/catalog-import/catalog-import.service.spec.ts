import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogImportError } from './catalog-import.errors';
import { CatalogImportService } from './catalog-import.service';

const CSV = Buffer.from(
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy\n' +
    '1,Producto,012345678905,BEB,BEB-JUG,2026-01-01T00:00:00Z,2026-01-02T00:00:00Z,qa,qa',
);

describe('CatalogImportService', () => {
  it('traduce un conflicto concurrente de unicidad a CATALOG_CONFLICT (sin cambios aplicados)', async () => {
    const prisma = {
      $transaction: jest.fn().mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      ),
    };
    const service = new CatalogImportService(prisma as unknown as PrismaService);

    await expect(
      service.importCatalog({ sourceName: 'x.csv', content: CSV, triggeredBy: 'qa' }),
    ).rejects.toMatchObject({ name: CatalogImportError.name, code: 'CATALOG_CONFLICT' });
  });

  it('rechaza el archivo antes de abrir una transacción si su estructura es inválida', async () => {
    const prisma = { $transaction: jest.fn() };
    const service = new CatalogImportService(prisma as unknown as PrismaService);

    await expect(
      service.previewCatalog({
        sourceName: 'x.csv',
        content: Buffer.from('a,b'),
        triggeredBy: 'qa',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_HEADER' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
