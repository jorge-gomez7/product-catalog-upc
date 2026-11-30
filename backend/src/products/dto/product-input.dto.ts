import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const trimOrNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/**
 * Datos editables de un producto (alta y actualización completa).
 * Los campos de auditoría no forman parte del contrato: los asigna el backend.
 *
 * Con `stopAtFirstError`, class-validator evalúa primero el decorador más
 * cercano a la propiedad: por eso la obligatoriedad va al final de la lista.
 */
export class ProductInputDto {
  /** Código UPC de 12 dígitos, como texto para preservar ceros iniciales. @example 012345678905 */
  @Transform(trim)
  @Matches(/^\d{12}$/, { message: 'upcCode debe tener exactamente 12 dígitos' })
  @IsString({ message: 'upcCode debe enviarse como texto' })
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  upcCode!: string;

  /** Descripción del producto (opcional). @example Jugo de Naranja 1L */
  @IsOptional()
  @Transform(trimOrNull)
  @MaxLength(255, { message: 'upcDescription no puede superar 255 caracteres' })
  @IsString({ message: 'upcDescription debe ser texto' })
  upcDescription?: string | null;

  /** @example BEB */
  @Transform(trimUpper)
  @Matches(/^[A-Z0-9]{1,10}$/, { message: 'categoryCode tiene un formato inválido' })
  @IsString({ message: 'categoryCode debe ser texto' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  categoryCode!: string;

  /** @example BEB-JUG */
  @Transform(trimUpper)
  @Matches(/^(?=.{1,20}$)[A-Z0-9]+(-[A-Z0-9]+)*$/, {
    message: 'subCategoryCode tiene un formato inválido',
  })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  subCategoryCode!: string;
}
