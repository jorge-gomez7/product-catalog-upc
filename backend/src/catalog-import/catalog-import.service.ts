import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogImportError } from './catalog-import.errors';
import {
  CatalogImportOptions,
  CatalogImportPreview,
  CatalogImportSource,
  CatalogImportSummary,
  ImportRowOutcome,
  ImportRowReport,
} from './catalog-import.types';
import { CsvRecord, CsvSyntaxError, parseCsv } from './domain/csv-parser';
import { hasErrors, hasWarnings, ImportIssue, issue, IssueCode } from './domain/import-issue';
import { isValidHeader, normalizeRow, NormalizedRow } from './domain/row-normalizer';

const DEFAULT_OPTIONS: CatalogImportOptions = { maxBytes: 5 * 1024 * 1024, maxRows: 50_000 };

// Serializa importaciones concurrentes (clave arbitraria y fija del proyecto).
const IMPORT_LOCK_KEY = 815_052_049;

type Tx = Prisma.TransactionClient;

interface PendingRow {
  lineNumber: number;
  rowHash: string;
  sourceId: string | null;
  rawLine: string;
  rawData: string[];
  normalized: NormalizedRow | null;
  status: ImportRowOutcome;
  issues: ImportIssue[];
  productId: number | null;
  /** Valores para mostrar en reportes (normalizados si existen, si no los originales). */
  display: { upcCode: string | null; description: string | null };
}

const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

const UPC_COLUMN = 2;
const DESCRIPTION_COLUMN = 1;

function displayValues(
  fields: string[],
  normalized: { upcCode: string; upcDescription: string | null } | null,
): PendingRow['display'] {
  if (normalized) return { upcCode: normalized.upcCode, description: normalized.upcDescription };
  const text = (value: string | undefined) => value?.trim().slice(0, 255) || null;
  return { upcCode: text(fields[UPC_COLUMN]), description: text(fields[DESCRIPTION_COLUMN]) };
}

/**
 * Importa un CSV de catálogo con trazabilidad completa e idempotencia.
 *
 * - Identidad del lote: SHA-256 del contenido. El mismo contenido nunca se
 *   importa dos veces; un archivo distinto con el mismo nombre es otro lote.
 * - Cada registro queda en `import_row` con su texto original, valores
 *   normalizados, estado e incidencias.
 * - Un registro idéntico a uno ya importado (en este u otro lote) se marca como
 *   duplicado, de modo que productos editados o eliminados no reaparecen.
 * - Todo ocurre en una transacción: la importación se aplica completa o no se aplica.
 */
@Injectable()
export class CatalogImportService {
  private readonly logger = new Logger(CatalogImportService.name);

  constructor(private readonly prisma: PrismaService) {}

  async importCatalog(
    source: CatalogImportSource,
    options: Partial<CatalogImportOptions> = {},
  ): Promise<CatalogImportSummary> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const startedAt = new Date();
    const contentSha256 = sha256(source.content);
    const records = this.parse(source.content, opts);
    const dataRecords = records.slice(1);

    const summary = await this.prisma
      .$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORT_LOCK_KEY})`;

          const existing = await tx.importBatch.findUnique({ where: { contentSha256 } });
          if (existing) return this.summaryFromBatch(tx, existing.id, true);

          return this.persistBatch(tx, source, contentSha256, dataRecords, startedAt);
        },
        { maxWait: 10_000, timeout: 120_000 },
      )
      .catch((error: unknown) => {
        // Un cambio concurrente del catálogo (p. ej. un alta manual con el mismo UPC)
        // viola una restricción única: la transacción se revierte completa.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new CatalogImportError(
            'CATALOG_CONFLICT',
            'El catálogo cambió durante la importación; no se aplicó ningún cambio. Analice el archivo nuevamente.',
          );
        }
        throw error;
      });

    this.logger.log(
      `Lote ${summary.batchId} (${summary.sourceName}) por ${source.triggeredBy}: ` +
        `${summary.rows.total} filas, ${summary.created.products} productos creados, ` +
        `${summary.rows.rejected} rechazadas, ${summary.rows.duplicates} duplicadas` +
        `${summary.alreadyImported ? ' [ya importado]' : ''}`,
    );
    return summary;
  }

  /**
   * Analiza el archivo con la misma lógica que la importación, sin escribir en la
   * base de datos. El resultado es orientativo: la confirmación vuelve a validar
   * todo contra el estado del catálogo en ese momento.
   */
  async previewCatalog(
    source: CatalogImportSource,
    options: Partial<CatalogImportOptions> = {},
  ): Promise<CatalogImportPreview> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    const contentSha256 = sha256(source.content);
    const dataRecords = this.parse(source.content, opts).slice(1);

    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.importBatch.findUnique({
          where: { contentSha256 },
          select: { id: true },
        });
        const { rows, created } = await this.processRecords(tx, dataRecords, { dryRun: true });
        const accepted = (r: PendingRow) =>
          r.status === 'IMPORTED' || r.status === 'IMPORTED_WITH_WARNINGS';

        return {
          sourceName: source.sourceName,
          contentSha256,
          byteSize: source.content.length,
          existingBatchId: existing?.id ?? null,
          rows: {
            total: rows.length,
            imported: rows.filter((r) => r.status === 'IMPORTED').length,
            importedWithWarnings: rows.filter((r) => r.status === 'IMPORTED_WITH_WARNINGS').length,
            duplicates: rows.filter((r) => r.status === 'DUPLICATE').length,
            rejected: rows.filter((r) => r.status === 'REJECTED').length,
            precisionLoss: rows.filter((r) => accepted(r) && r.normalized?.upcPrecisionLoss).length,
          },
          wouldCreate: created,
          rowReports: rows.map((row) => ({
            lineNumber: row.lineNumber,
            sourceId: row.sourceId,
            upcCode: row.display.upcCode,
            description: row.display.description,
            status: row.status,
            issues: row.issues,
          })),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 60_000 },
    );
  }

  private async persistBatch(
    tx: Tx,
    source: CatalogImportSource,
    contentSha256: string,
    dataRecords: CsvRecord[],
    startedAt: Date,
  ): Promise<CatalogImportSummary> {
    const { rows, created } = await this.processRecords(tx, dataRecords, { dryRun: false });
    const count = (status: ImportRowOutcome) => rows.filter((r) => r.status === status).length;

    const batch = await tx.importBatch.create({
      data: {
        sourceName: source.sourceName.slice(0, 255),
        contentSha256,
        byteSize: source.content.length,
        triggeredBy: source.triggeredBy.slice(0, 254),
        totalRows: rows.length,
        importedRows: count('IMPORTED'),
        importedWithWarnings: count('IMPORTED_WITH_WARNINGS'),
        duplicateRows: count('DUPLICATE'),
        rejectedRows: count('REJECTED'),
        precisionLossRows: rows.filter(
          (r) => r.productId !== null && r.normalized?.upcPrecisionLoss,
        ).length,
        categoriesCreated: created.categories,
        subcategoriesCreated: created.subcategories,
        productsCreated: created.products,
        startedAt,
        finishedAt: new Date(),
      },
    });

    await tx.importRow.createMany({
      data: rows.map((row) => ({
        batchId: batch.id,
        lineNumber: row.lineNumber,
        rowHash: row.rowHash,
        sourceId: row.sourceId?.slice(0, 50) ?? null,
        rawLine: row.rawLine,
        rawData: row.rawData,
        normalizedData: row.normalized
          ? {
              ...row.normalized,
              dateAdded: row.normalized.dateAdded.toISOString(),
              updatedDate: row.normalized.updatedDate.toISOString(),
            }
          : Prisma.JsonNull,
        status: row.status,
        issues: row.issues as unknown as Prisma.InputJsonValue,
        productId: row.productId,
      })),
    });

    return this.summaryFromBatch(tx, batch.id, false);
  }

  private parse(content: Buffer, opts: CatalogImportOptions): CsvRecord[] {
    if (content.length === 0) throw new CatalogImportError('EMPTY_FILE', 'El archivo está vacío');
    if (content.length > opts.maxBytes) {
      throw new CatalogImportError(
        'FILE_TOO_LARGE',
        `El archivo supera el máximo de ${opts.maxBytes} bytes`,
      );
    }

    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(content);
    } catch {
      throw new CatalogImportError('INVALID_ENCODING', 'El archivo no está codificado en UTF-8');
    }
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    // Un CSV de texto no contiene bytes nulos: protege ante binarios renombrados.
    if (text.includes('\u0000')) {
      throw new CatalogImportError('INVALID_ENCODING', 'El archivo contiene datos binarios');
    }

    let records: CsvRecord[];
    try {
      records = parseCsv(text);
    } catch (error) {
      if (error instanceof CsvSyntaxError)
        throw new CatalogImportError('INVALID_CSV', error.message);
      throw error;
    }

    if (records.length === 0 || !isValidHeader(records[0].fields)) {
      throw new CatalogImportError(
        'INVALID_HEADER',
        'El encabezado no coincide con las columnas esperadas del catálogo',
      );
    }
    if (records.length === 1) {
      throw new CatalogImportError('EMPTY_FILE', 'El archivo no contiene registros de datos');
    }
    if (records.length - 1 > opts.maxRows) {
      throw new CatalogImportError(
        'TOO_MANY_ROWS',
        `El archivo supera el máximo de ${opts.maxRows} registros`,
      );
    }
    return records;
  }

  /**
   * Valida cada fila contra el archivo y el catálogo. Con `dryRun` no escribe en
   * la base de datos: simula en memoria las altas para que las validaciones entre
   * filas (UPC repetidos, jerarquía nueva) den el mismo resultado que la importación.
   */
  private async processRecords(
    tx: Tx,
    records: CsvRecord[],
    { dryRun }: { dryRun: boolean },
  ): Promise<{
    rows: PendingRow[];
    created: { categories: number; subcategories: number; products: number };
  }> {
    const prepared = records.map((record) => ({
      record,
      rowHash: sha256(record.raw),
      ...normalizeRow(record),
    }));

    // Estado existente necesario para validaciones entre filas y contra el catálogo.
    const categories = new Set(
      (await tx.category.findMany({ select: { code: true } })).map((c) => c.code),
    );
    const subcategoryParent = new Map(
      (await tx.subcategory.findMany({ select: { code: true, categoryCode: true } })).map((s) => [
        s.code,
        s.categoryCode,
      ]),
    );
    const candidateUpcs = prepared.flatMap((p) => (p.normalized ? [p.normalized.upcCode] : []));
    const upcOwner = new Map<string, string>(
      (
        await tx.product.findMany({
          where: { upcCode: { in: candidateUpcs } },
          select: { id: true, upcCode: true },
        })
      ).map((p) => [p.upcCode, `el producto existente con id ${p.id}`]),
    );
    const previouslyImported = new Map(
      (
        await tx.importRow.findMany({
          where: {
            rowHash: { in: prepared.map((p) => p.rowHash) },
            status: { in: ['IMPORTED', 'IMPORTED_WITH_WARNINGS'] },
          },
          select: { rowHash: true, lineNumber: true, batchId: true },
        })
      ).map((r) => [r.rowHash, r]),
    );

    const seenHashes = new Map<string, number>();
    const seenSourceIds = new Map<string, number>();
    const created = { categories: 0, subcategories: 0, products: 0 };
    const rows: PendingRow[] = [];

    for (const item of prepared) {
      const { record, rowHash, sourceId } = item;
      const issues = [...item.issues];
      let normalized = item.normalized;
      let productId: number | null = null;
      let status: ImportRowOutcome;

      const firstLine = seenHashes.get(rowHash);
      const previous = previouslyImported.get(rowHash);

      if (firstLine !== undefined || previous) {
        const reference =
          firstLine !== undefined
            ? `la línea ${firstLine} de este archivo`
            : `la línea ${previous!.lineNumber} del lote ${previous!.batchId}`;
        issues.length = 0;
        issues.push(
          issue(
            IssueCode.DUPLICATE_ROW,
            'info',
            `Registro idéntico a ${reference}; no se importa de nuevo`,
          ),
        );
        status = 'DUPLICATE';
        normalized = null;
      } else {
        if (sourceId) {
          const sourceLine = seenSourceIds.get(sourceId);
          if (sourceLine !== undefined) {
            issues.push(
              issue(
                IssueCode.SOURCE_ID_REPEATED,
                'warning',
                `El Id de origen ${sourceId} ya apareció en la línea ${sourceLine} con otro contenido`,
                { field: 'Id', originalValue: sourceId },
              ),
            );
          } else {
            seenSourceIds.set(sourceId, record.lineNumber);
          }
        }

        if (normalized) {
          const parent = subcategoryParent.get(normalized.subCategoryCode);
          if (parent && parent !== normalized.categoryCode) {
            issues.push(
              issue(
                IssueCode.SUBCATEGORY_CATEGORY_MISMATCH,
                'error',
                `La SubCategoría ${normalized.subCategoryCode} pertenece a la Categoría ${parent}`,
                { field: 'SubCategoryCode' },
              ),
            );
          }
          const owner = upcOwner.get(normalized.upcCode);
          if (owner) {
            issues.push(
              issue(
                IssueCode.UPC_CONFLICT,
                'error',
                `El UPC ${normalized.upcCode} ya está asignado a ${owner}`,
                {
                  field: 'UpcCode',
                  normalizedValue: normalized.upcCode,
                },
              ),
            );
          }
        }

        if (!normalized || hasErrors(issues)) {
          status = 'REJECTED';
        } else {
          productId = dryRun
            ? (this.simulateProduct(normalized, categories, subcategoryParent, created), null)
            : await this.persistProduct(tx, normalized, categories, subcategoryParent, created);
          upcOwner.set(normalized.upcCode, `la línea ${record.lineNumber} de este archivo`);
          status = hasWarnings(issues) ? 'IMPORTED_WITH_WARNINGS' : 'IMPORTED';
        }
      }

      seenHashes.set(rowHash, seenHashes.get(rowHash) ?? record.lineNumber);
      rows.push({
        lineNumber: record.lineNumber,
        rowHash,
        sourceId,
        rawLine: record.raw,
        rawData: record.fields,
        normalized,
        status,
        issues,
        productId,
        display: displayValues(record.fields, item.normalized),
      });
    }

    return { rows, created };
  }

  /** Registra en memoria lo que `persistProduct` crearía (modo simulación). */
  private simulateProduct(
    row: NormalizedRow,
    categories: Set<string>,
    subcategoryParent: Map<string, string>,
    created: { categories: number; subcategories: number; products: number },
  ): void {
    if (!categories.has(row.categoryCode)) {
      categories.add(row.categoryCode);
      created.categories++;
    }
    if (!subcategoryParent.has(row.subCategoryCode)) {
      subcategoryParent.set(row.subCategoryCode, row.categoryCode);
      created.subcategories++;
    }
    created.products++;
  }

  private async persistProduct(
    tx: Tx,
    row: NormalizedRow,
    categories: Set<string>,
    subcategoryParent: Map<string, string>,
    created: { categories: number; subcategories: number; products: number },
  ): Promise<number> {
    if (!categories.has(row.categoryCode)) {
      await tx.category.create({ data: { code: row.categoryCode } });
      categories.add(row.categoryCode);
      created.categories++;
    }
    if (!subcategoryParent.has(row.subCategoryCode)) {
      await tx.subcategory.create({
        data: { code: row.subCategoryCode, categoryCode: row.categoryCode },
      });
      subcategoryParent.set(row.subCategoryCode, row.categoryCode);
      created.subcategories++;
    }

    const product = await tx.product.create({
      data: {
        upcCode: row.upcCode,
        upcPrecisionLoss: row.upcPrecisionLoss,
        upcDescription: row.upcDescription,
        subcategoryCode: row.subCategoryCode,
        dateAdded: row.dateAdded,
        updatedDate: row.updatedDate,
        addedBy: row.addedBy,
        modifiedBy: row.modifiedBy,
      },
      select: { id: true },
    });
    created.products++;
    return product.id;
  }

  private async summaryFromBatch(
    tx: Tx,
    batchId: number,
    alreadyImported: boolean,
  ): Promise<CatalogImportSummary> {
    const batch = await tx.importBatch.findUniqueOrThrow({ where: { id: batchId } });
    const flagged = await tx.importRow.findMany({
      where: { batchId, status: { not: 'IMPORTED' } },
      orderBy: { lineNumber: 'asc' },
      select: {
        lineNumber: true,
        sourceId: true,
        status: true,
        issues: true,
        rawData: true,
        normalizedData: true,
      },
    });
    const [categories, subcategories, products] = await Promise.all([
      tx.category.count(),
      tx.subcategory.count(),
      tx.product.count(),
    ]);

    const rowReports: ImportRowReport[] = flagged.map((row) => ({
      lineNumber: row.lineNumber,
      sourceId: row.sourceId,
      ...displayValues(
        row.rawData as string[],
        row.normalizedData as { upcCode: string; upcDescription: string | null } | null,
      ),
      status: row.status,
      issues: row.issues as unknown as ImportIssue[],
    }));

    return {
      batchId: batch.id,
      sourceName: batch.sourceName,
      contentSha256: batch.contentSha256,
      alreadyImported,
      rows: {
        total: batch.totalRows,
        imported: batch.importedRows,
        importedWithWarnings: batch.importedWithWarnings,
        duplicates: batch.duplicateRows,
        rejected: batch.rejectedRows,
        precisionLoss: batch.precisionLossRows,
      },
      created: alreadyImported
        ? { categories: 0, subcategories: 0, products: 0 }
        : {
            categories: batch.categoriesCreated,
            subcategories: batch.subcategoriesCreated,
            products: batch.productsCreated,
          },
      catalogTotals: { categories, subcategories, products },
      rowReports,
    };
  }
}
