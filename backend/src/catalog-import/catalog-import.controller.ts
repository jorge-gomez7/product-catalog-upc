import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  PayloadTooLargeException,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { createHash } from 'node:crypto';
import type { AuthenticatedUser } from '../auth/auth.types';
import { UserRole } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ApiErrorResponses } from '../common/api-error-responses.decorator';
import {
  CatalogImportPreviewDto,
  CatalogImportResultDto,
  ConfirmImportDto,
} from './catalog-import.dto';
import { CatalogImportError } from './catalog-import.errors';
import { CatalogImportService } from './catalog-import.service';

/** Tamaño máximo del CSV cargado desde la interfaz (la CLI admite archivos mayores). */
export const CSV_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

/** Subconjunto del archivo que entrega multer en memoria (sin archivos temporales). */
interface UploadedCsvFile {
  originalname: string;
  size: number;
  buffer: Buffer;
}

const uploadInterceptor = FileInterceptor('file', {
  // Sin `dest`/`storage`: multer conserva el archivo en memoria y nunca escribe a disco.
  limits: { fileSize: CSV_UPLOAD_MAX_BYTES, files: 1, fields: 2, fieldSize: 1024, parts: 3 },
});

const fileSchema = (withHash: boolean) => ({
  schema: {
    type: 'object',
    required: withHash ? ['file', 'expectedSha256'] : ['file'],
    properties: {
      file: { type: 'string', format: 'binary', description: 'Archivo CSV (máximo 2 MB)' },
      ...(withHash ? { expectedSha256: { type: 'string', pattern: '^[0-9a-f]{64}$' } } : {}),
    },
  },
});

/** El nombre es solo informativo: se elimina cualquier ruta y carácter de control. */
function safeSourceName(originalName: string): string {
  const base = originalName.split(/[\\/]/).pop() ?? '';
  const clean = [...base]
    .filter((char) => char >= ' ' && char !== '\u007f')
    .join('')
    .trim();
  return clean.slice(0, 255) || 'archivo.csv';
}

function requireFile(file: UploadedCsvFile | undefined): UploadedCsvFile {
  if (!file || file.size === 0) {
    throw new BadRequestException({
      code: file ? 'EMPTY_FILE' : 'FILE_REQUIRED',
      message: file ? 'El archivo está vacío' : 'Adjunte un archivo CSV en el campo "file"',
    });
  }
  return file;
}

function toHttpError(error: unknown): unknown {
  if (!(error instanceof CatalogImportError)) return error;
  const body = { code: error.code, message: error.message };
  if (error.code === 'FILE_TOO_LARGE') return new PayloadTooLargeException(body);
  if (error.code === 'CATALOG_CONFLICT') return new ConflictException(body);
  return new BadRequestException(body);
}

/**
 * Importación de catálogo desde la interfaz (solo administradores). Es un
 * adaptador de entrada: toda la lógica vive en CatalogImportService, la misma que
 * usa `npm run db:load`. El contenido se valida por su estructura, no por la
 * extensión ni el tipo MIME declarados.
 */
@ApiTags('catalog-imports')
@ApiBearerAuth()
@Roles(UserRole.admin)
@ApiErrorResponses(400, 401, 403, 413)
@Controller('catalog-imports')
export class CatalogImportController {
  constructor(private readonly imports: CatalogImportService) {}

  /** Analiza el archivo y devuelve el resultado previsto por fila, sin modificar la base de datos. */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(uploadInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileSchema(false))
  @ApiOperation({ summary: 'Previsualizar una importación CSV (admin)' })
  async preview(
    @UploadedFile() upload: UploadedCsvFile | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CatalogImportPreviewDto> {
    const file = requireFile(upload);
    try {
      return await this.imports.previewCatalog(
        {
          sourceName: safeSourceName(file.originalname),
          content: file.buffer,
          triggeredBy: user.username,
        },
        { maxBytes: CSV_UPLOAD_MAX_BYTES },
      );
    } catch (error) {
      throw toHttpError(error);
    }
  }

  /**
   * Ejecuta la importación. El archivo se reenvía y debe coincidir con el
   * previsualizado (SHA-256); todas las validaciones se repiten contra el estado
   * actual del catálogo dentro de una transacción.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(uploadInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileSchema(true))
  @ApiOperation({ summary: 'Confirmar una importación CSV previsualizada (admin)' })
  @ApiErrorResponses(409)
  async confirm(
    @UploadedFile() upload: UploadedCsvFile | undefined,
    @Body() dto: ConfirmImportDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CatalogImportResultDto> {
    const file = requireFile(upload);
    const contentSha256 = createHash('sha256').update(file.buffer).digest('hex');
    if (contentSha256 !== dto.expectedSha256) {
      throw new ConflictException({
        code: 'PREVIEW_MISMATCH',
        message:
          'El archivo no coincide con el previsualizado; analícelo nuevamente antes de confirmar',
      });
    }

    try {
      return await this.imports.importCatalog(
        {
          sourceName: safeSourceName(file.originalname),
          content: file.buffer,
          triggeredBy: user.username,
        },
        { maxBytes: CSV_UPLOAD_MAX_BYTES },
      );
    } catch (error) {
      throw toHttpError(error);
    }
  }
}
