import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryDto, SubcategoryDto } from './category.dto';

/** Consulta de solo lectura de la clasificación (el CRUD está fuera del alcance). */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CategoryDto[]> {
    return this.prisma.category.findMany({
      select: { code: true, name: true },
      orderBy: { code: 'asc' },
    });
  }

  async findSubcategories(categoryCode: string): Promise<SubcategoryDto[]> {
    const category = await this.prisma.category.findUnique({
      where: { code: categoryCode },
      select: {
        subcategories: {
          select: { code: true, name: true, categoryCode: true },
          orderBy: { code: 'asc' },
        },
      },
    });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: `No existe la Categoría ${categoryCode}`,
      });
    }
    return category.subcategories;
  }
}
