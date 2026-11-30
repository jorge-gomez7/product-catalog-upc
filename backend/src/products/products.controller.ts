import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../auth/auth.types';
import { UserRole } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ApiErrorResponses } from '../common/api-error-responses.decorator';
import { ParseIdPipe } from '../common/param-pipes';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { ProductInputDto } from './dto/product-input.dto';
import { ProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@ApiBearerAuth()
@ApiErrorResponses(401)
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /**
   * Lista los productos. Sin `limit`/`offset` devuelve el catálogo completo;
   * con ellos, una página. El total se informa en la cabecera X-Total-Count.
   */
  @Get()
  @ApiOperation({ summary: 'Listar productos (admin, manager)' })
  @ApiOkResponse({
    type: [ProductDto],
    headers: {
      'X-Total-Count': {
        description: 'Total de productos que cumplen el filtro',
        schema: { type: 'integer' },
      },
    },
  })
  @ApiErrorResponses(400)
  async list(
    @Query() query: ListProductsQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ProductDto[]> {
    const { items, total } = await this.products.list(query);
    res.setHeader('X-Total-Count', String(total));
    return items;
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un producto (admin, manager)' })
  @ApiErrorResponses(400, 404)
  findOne(@Param('id', ParseIdPipe) id: number): Promise<ProductDto> {
    return this.products.findOne(id);
  }

  @Post()
  @Roles(UserRole.admin)
  @ApiOperation({ summary: 'Crear un producto (admin)' })
  @ApiErrorResponses(400, 403, 409)
  create(
    @Body() dto: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductDto> {
    return this.products.create(dto, user);
  }

  @Put(':id')
  @Roles(UserRole.admin)
  @ApiOperation({ summary: 'Actualizar un producto (admin)' })
  @ApiErrorResponses(400, 403, 404, 409)
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductDto> {
    return this.products.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(UserRole.admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un producto (admin)' })
  @ApiErrorResponses(400, 403, 404)
  remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    return this.products.remove(id);
  }
}
