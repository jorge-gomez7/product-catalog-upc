import { Controller, Get, HttpCode, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

const DB_TIMEOUT_MS = 2_000;

export class HealthDto {
  /** @example ok */
  status!: 'ok' | 'error';
  /** @example up */
  database!: 'up' | 'down';
}

/**
 * Estado de la API y de su conexión a PostgreSQL (healthcheck de Docker).
 * Público y sin información sensible: no expone versiones, hosts ni errores.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Estado de la API y de la base de datos (200 o 503)' })
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthDto> {
    const databaseUp = await Promise.race([
      this.prisma.$queryRaw`SELECT 1`.then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), DB_TIMEOUT_MS)),
    ]).catch(() => false);

    res.setHeader('Cache-Control', 'no-store');
    if (!databaseUp) res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: databaseUp ? 'ok' : 'error', database: databaseUp ? 'up' : 'down' };
  }
}
