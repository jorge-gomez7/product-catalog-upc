import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 50;

/**
 * Parámetros opcionales del listado. Sin `limit` ni `offset` se devuelve el
 * catálogo completo (requerimiento HU-02); con cualquiera de ellos, una página.
 * El total de coincidencias se informa siempre en la cabecera `X-Total-Count`.
 */
export class ListProductsQueryDto {
  /** Tamaño de página (1–100). Por defecto 50 si solo se envía `offset`. */
  @IsOptional()
  @Type(() => Number)
  @Max(MAX_PAGE_SIZE, { message: `limit no puede superar ${MAX_PAGE_SIZE}` })
  @Min(1, { message: 'limit debe ser al menos 1' })
  @IsInt({ message: 'limit debe ser un número entero' })
  limit?: number;

  /** Cantidad de registros a omitir (>= 0). */
  @IsOptional()
  @Type(() => Number)
  @Max(1_000_000, { message: 'offset no puede superar 1000000' })
  @Min(0, { message: 'offset no puede ser negativo' })
  @IsInt({ message: 'offset debe ser un número entero' })
  offset?: number;

  /** Filtro exacto por UPC (permite verificar si un código ya existe). */
  @IsOptional()
  @Matches(/^\d{12}$/, { message: 'upcCode debe tener exactamente 12 dígitos' })
  upcCode?: string;
}
