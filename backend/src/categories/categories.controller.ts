import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrorResponses } from '../common/api-error-responses.decorator';
import { ParseCategoryCodePipe } from '../common/param-pipes';
import { CategoriesService } from './categories.service';
import { CategoryDto, SubcategoryDto } from './category.dto';

@ApiTags('categories')
@ApiBearerAuth()
@ApiErrorResponses(401)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar Categorías (solo lectura)' })
  findAll(): Promise<CategoryDto[]> {
    return this.categories.findAll();
  }

  @Get(':categoryCode/subcategories')
  @ApiOperation({ summary: 'Listar SubCategorías de una Categoría (solo lectura)' })
  @ApiErrorResponses(400, 404)
  findSubcategories(
    @Param('categoryCode', ParseCategoryCodePipe) categoryCode: string,
  ): Promise<SubcategoryDto[]> {
    return this.categories.findSubcategories(categoryCode);
  }
}
