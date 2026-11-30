import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

const MAX_INT32 = 2_147_483_647;

/** Valida un identificador numérico positivo dentro del rango INTEGER de PostgreSQL. */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^\d{1,10}$/.test(value) ? Number(value) : NaN;
    if (!Number.isInteger(id) || id < 1 || id > MAX_INT32) {
      throw new BadRequestException({
        code: 'INVALID_ID',
        message: 'El id debe ser un número entero positivo',
        details: [{ field: 'id', message: 'El id debe ser un número entero positivo' }],
      });
    }
    return id;
  }
}

/** Normaliza (mayúsculas) y valida un código de Categoría recibido en la ruta. */
@Injectable()
export class ParseCategoryCodePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const code = value.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,10}$/.test(code)) {
      throw new BadRequestException({
        code: 'INVALID_CATEGORY_CODE',
        message: 'El código de Categoría tiene un formato inválido',
        details: [{ field: 'categoryCode', message: 'Formato inválido' }],
      });
    }
    return code;
  }
}
