import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser, UserRole } from '../auth/auth.types';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductsService } from './products.service';

const admin: AuthenticatedUser = { id: 1, username: 'admin@prueba.local', role: UserRole.admin };
const input: ProductInputDto = {
  upcCode: '012345678905',
  upcDescription: 'Jugo',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-JUG',
};

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('error', { code, clientVersion: 'test' });

const storedProduct = {
  id: 10,
  upcCode: '012345678905',
  upcPrecisionLoss: false,
  upcDescription: 'Jugo',
  subcategoryCode: 'BEB-JUG',
  subcategory: { categoryCode: 'BEB' },
  dateAdded: new Date('2026-01-15T14:30:00.000Z'),
  updatedDate: new Date('2026-01-15T14:30:00.000Z'),
  addedBy: 'admin@prueba.local',
  modifiedBy: 'admin@prueba.local',
};

describe('ProductsService', () => {
  let prisma: {
    product: Record<'findUnique' | 'create' | 'update' | 'delete', jest.Mock>;
    subcategory: { findUnique: jest.Mock };
    category: { count: jest.Mock };
  };
  let service: ProductsService;

  beforeEach(() => {
    prisma = {
      product: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue(storedProduct),
        update: jest.fn().mockResolvedValue(storedProduct),
        delete: jest.fn(),
      },
      subcategory: { findUnique: jest.fn().mockResolvedValue({ categoryCode: 'BEB' }) },
      category: { count: jest.fn().mockResolvedValue(1) },
    };
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  describe('create', () => {
    it('asigna la auditoría desde el usuario autenticado y devuelve fechas ISO sin milisegundos', async () => {
      const result = await service.create(input, admin);
      const data = (prisma.product.create.mock.calls[0] as [{ data: Record<string, unknown> }])[0]
        .data;

      expect(data).toMatchObject({ addedBy: admin.username, modifiedBy: admin.username });
      expect(data.dateAdded).toEqual(data.updatedDate);
      expect((data.dateAdded as Date).getMilliseconds()).toBe(0);
      expect(result.dateAdded).toBe('2026-01-15T14:30:00Z');
      expect(result.categoryCode).toBe('BEB');
    });

    it('traduce la violación de unicidad del UPC a 409', async () => {
      prisma.product.create.mockRejectedValue(prismaError('P2002'));
      await expect(service.create(input, admin)).rejects.toThrow(ConflictException);
    });

    it('400 si la SubCategoría pertenece a otra Categoría', async () => {
      prisma.subcategory.findUnique.mockResolvedValue({ categoryCode: 'LAC' });
      await expect(service.create(input, admin)).rejects.toMatchObject({
        response: { code: 'SUBCATEGORY_CATEGORY_MISMATCH' },
      });
      expect(prisma.product.create).not.toHaveBeenCalled();
    });

    it('distingue Categoría inexistente de SubCategoría inexistente', async () => {
      prisma.subcategory.findUnique.mockResolvedValue(null);
      prisma.category.count.mockResolvedValue(0);
      await expect(service.create(input, admin)).rejects.toMatchObject({
        response: { code: 'CATEGORY_NOT_FOUND', details: [{ field: 'categoryCode' }] },
      });

      prisma.category.count.mockResolvedValue(1);
      await expect(service.create(input, admin)).rejects.toMatchObject({
        response: { code: 'SUBCATEGORY_NOT_FOUND', details: [{ field: 'subCategoryCode' }] },
      });
    });

    it('propaga errores inesperados sin ocultarlos', async () => {
      prisma.product.create.mockRejectedValue(new Error('conexión perdida'));
      await expect(service.create(input, admin)).rejects.toThrow('conexión perdida');
    });
  });

  describe('update', () => {
    it('404 si el producto no existe', async () => {
      prisma.product.findUnique.mockResolvedValue(null);
      await expect(service.update(99, input, admin)).rejects.toThrow(NotFoundException);
    });

    it('no modifica los datos de alta y conserva la marca de precisión si el UPC no cambia', async () => {
      prisma.product.findUnique.mockResolvedValue({
        upcCode: input.upcCode,
        upcPrecisionLoss: true,
      });
      await service.update(10, input, admin);
      const data = (prisma.product.update.mock.calls[0] as [{ data: Record<string, unknown> }])[0]
        .data;

      expect(data).not.toHaveProperty('dateAdded');
      expect(data).not.toHaveProperty('addedBy');
      expect(data).toMatchObject({ modifiedBy: admin.username, upcPrecisionLoss: true });
    });

    it('retira la marca de precisión cuando el usuario corrige el UPC', async () => {
      prisma.product.findUnique.mockResolvedValue({
        upcCode: '424000000000',
        upcPrecisionLoss: true,
      });
      await service.update(10, input, admin);
      const data = (prisma.product.update.mock.calls[0] as [{ data: Record<string, unknown> }])[0]
        .data;
      expect(data.upcPrecisionLoss).toBe(false);
    });

    it('409 si el nuevo UPC pertenece a otro producto; 404 si fue eliminado en paralelo', async () => {
      prisma.product.findUnique.mockResolvedValue({ upcCode: 'x', upcPrecisionLoss: false });
      prisma.product.update.mockRejectedValueOnce(prismaError('P2002'));
      await expect(service.update(10, input, admin)).rejects.toThrow(ConflictException);

      prisma.product.update.mockRejectedValueOnce(prismaError('P2025'));
      await expect(service.update(10, input, admin)).rejects.toThrow(NotFoundException);
    });

    it('valida la clasificación antes de actualizar', async () => {
      prisma.product.findUnique.mockResolvedValue({ upcCode: 'x', upcPrecisionLoss: false });
      prisma.subcategory.findUnique.mockResolvedValue({ categoryCode: 'LAC' });
      await expect(service.update(10, input, admin)).rejects.toThrow(BadRequestException);
      expect(prisma.product.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('404 si el producto no existe', async () => {
      prisma.product.delete.mockRejectedValue(prismaError('P2025'));
      await expect(service.remove(99)).rejects.toThrow(NotFoundException);
    });
  });
});
