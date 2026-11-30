import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { nowTruncatedToSeconds } from '../common/iso-date';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_PAGE_SIZE, ListProductsQueryDto } from './dto/list-products-query.dto';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductDto } from './dto/product.dto';
import { productInclude, toProductDto } from './product.mapper';

const isPrismaError = (error: unknown, code: string): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListProductsQueryDto): Promise<{ items: ProductDto[]; total: number }> {
    const where: Prisma.ProductWhereInput = query.upcCode ? { upcCode: query.upcCode } : {};
    const paginated = query.limit !== undefined || query.offset !== undefined;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: { id: 'asc' },
        ...(paginated ? { skip: query.offset ?? 0, take: query.limit ?? DEFAULT_PAGE_SIZE } : {}),
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items: items.map(toProductDto), total };
  }

  async findOne(id: number): Promise<ProductDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: productInclude,
    });
    if (!product) throw this.notFound(id);
    return toProductDto(product);
  }

  async create(dto: ProductInputDto, user: AuthenticatedUser): Promise<ProductDto> {
    await this.assertValidClassification(dto.categoryCode, dto.subCategoryCode);
    const now = nowTruncatedToSeconds();

    try {
      const product = await this.prisma.product.create({
        data: {
          upcCode: dto.upcCode,
          upcDescription: dto.upcDescription ?? null,
          subcategoryCode: dto.subCategoryCode,
          // Auditoría asignada exclusivamente por el backend.
          dateAdded: now,
          updatedDate: now,
          addedBy: user.username,
          modifiedBy: user.username,
        },
        include: productInclude,
      });
      return toProductDto(product);
    } catch (error) {
      throw this.translateWriteError(error, dto.upcCode);
    }
  }

  async update(id: number, dto: ProductInputDto, user: AuthenticatedUser): Promise<ProductDto> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { upcCode: true, upcPrecisionLoss: true },
    });
    if (!existing) throw this.notFound(id);
    await this.assertValidClassification(dto.categoryCode, dto.subCategoryCode);

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          upcCode: dto.upcCode,
          // Un UPC capturado por un usuario es exacto; solo se conserva la marca
          // de pérdida de precisión si el código no cambió.
          upcPrecisionLoss: dto.upcCode === existing.upcCode ? existing.upcPrecisionLoss : false,
          upcDescription: dto.upcDescription ?? null,
          subcategoryCode: dto.subCategoryCode,
          updatedDate: nowTruncatedToSeconds(),
          modifiedBy: user.username,
        },
        include: productInclude,
      });
      return toProductDto(product);
    } catch (error) {
      throw this.translateWriteError(error, dto.upcCode, id);
    }
  }

  async remove(id: number): Promise<void> {
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      if (isPrismaError(error, 'P2025')) throw this.notFound(id);
      throw error;
    }
  }

  /** Valida existencia de Categoría y SubCategoría y que la segunda pertenezca a la primera. */
  private async assertValidClassification(categoryCode: string, subCategoryCode: string) {
    const subcategory = await this.prisma.subcategory.findUnique({
      where: { code: subCategoryCode },
      select: { categoryCode: true },
    });

    if (!subcategory) {
      const categoryExists = await this.prisma.category.count({ where: { code: categoryCode } });
      const [field, message] = categoryExists
        ? ['subCategoryCode', `No existe la SubCategoría ${subCategoryCode}`]
        : ['categoryCode', `No existe la Categoría ${categoryCode}`];
      throw new BadRequestException({
        code: categoryExists ? 'SUBCATEGORY_NOT_FOUND' : 'CATEGORY_NOT_FOUND',
        message,
        details: [{ field, message }],
      });
    }

    if (subcategory.categoryCode !== categoryCode) {
      const message = `La SubCategoría ${subCategoryCode} no pertenece a la Categoría ${categoryCode}`;
      throw new BadRequestException({
        code: 'SUBCATEGORY_CATEGORY_MISMATCH',
        message,
        details: [{ field: 'subCategoryCode', message }],
      });
    }
  }

  private translateWriteError(error: unknown, upcCode: string, id?: number): unknown {
    if (isPrismaError(error, 'P2002')) {
      const message = `Ya existe un producto con el UPC ${upcCode}`;
      return new ConflictException({
        code: 'UPC_ALREADY_EXISTS',
        message,
        details: [{ field: 'upcCode', message }],
      });
    }
    if (id !== undefined && isPrismaError(error, 'P2025')) return this.notFound(id);
    return error;
  }

  private notFound(id: number): NotFoundException {
    return new NotFoundException({
      code: 'PRODUCT_NOT_FOUND',
      message: `No existe un producto con id ${id}`,
    });
  }
}
