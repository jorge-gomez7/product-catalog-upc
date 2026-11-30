import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import type { ProductDto } from '../src/products/dto/product.dto';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  ADMIN,
  createTestApp,
  errorBody,
  importOfficialCsv,
  loginAs,
  MANAGER,
  resetDatabase,
  seedUsers,
} from './support/test-app';

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const VALID = { upcCode: '000000000017', categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' };

describe('Catálogo y CRUD de productos (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let managerToken: string;

  const http = () => request(app.getHttpServer());
  const asAdmin = (req: request.Test) => req.set('Authorization', `Bearer ${adminToken}`);
  const asManager = (req: request.Test) => req.set('Authorization', `Bearer ${managerToken}`);

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
    await seedUsers(app);
    await importOfficialCsv(app);
    adminToken = await loginAs(app, ADMIN);
    managerToken = await loginAs(app, MANAGER);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Categorías (solo lectura)', () => {
    it('lista las Categorías', async () => {
      const res = await asManager(http().get('/categories')).expect(200);
      expect((res.body as { code: string }[]).map((c) => c.code)).toEqual([
        'BEB',
        'LAC',
        'LIM',
        'PAN',
        'SNK',
      ]);
    });

    it('lista las SubCategorías de una Categoría (código sin distinguir mayúsculas)', async () => {
      const res = await asManager(http().get('/categories/lac/subcategories')).expect(200);
      expect(res.body).toEqual([
        { code: 'LAC-LEC', name: null, categoryCode: 'LAC' },
        { code: 'LAC-QUE', name: null, categoryCode: 'LAC' },
        { code: 'LAC-YOG', name: null, categoryCode: 'LAC' },
      ]);
    });

    it('404 para una Categoría inexistente y 400 para un código inválido', async () => {
      await asManager(http().get('/categories/XYZ/subcategories')).expect(404);
      await asManager(http().get('/categories/%20;drop/subcategories')).expect(400);
    });

    it('401 sin token', async () => {
      await http().get('/categories').expect(401);
    });
  });

  describe('Consulta de productos (admin y manager)', () => {
    it('devuelve el catálogo completo sin parámetros de paginación', async () => {
      const res = await asManager(http().get('/products')).expect(200);
      const items = res.body as ProductDto[];

      expect(items).toHaveLength(111);
      expect(res.headers['x-total-count']).toBe('111');
      expect(items[0]).toEqual({
        id: 1,
        upcCode: '795106933306',
        upcPrecisionLoss: false,
        upcDescription: 'Bebida Energizante Sin Azúcar 473ml Pack 6',
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-ENE',
        dateAdded: '2025-11-26T17:03:38Z',
        updatedDate: '2025-11-30T17:03:38Z',
        addedBy: 'dhernandez',
        modifiedBy: 'kmartinez',
      });
    });

    it('pagina con limit/offset manteniendo un arreglo y el total en X-Total-Count', async () => {
      const res = await asManager(http().get('/products?limit=5&offset=10')).expect(200);
      const items = res.body as ProductDto[];

      expect(Array.isArray(items)).toBe(true);
      expect(items.map((p) => p.id)).toEqual([11, 12, 13, 14, 15]);
      expect(res.headers['x-total-count']).toBe('111');
    });

    it('usa 50 como tamaño de página si solo se envía offset', async () => {
      const res = await asManager(http().get('/products?offset=100')).expect(200);
      expect(res.body).toHaveLength(11);
    });

    it.each([
      ['limit=0', 'limit'],
      ['limit=101', 'limit'],
      ['limit=abc', 'limit'],
      ['limit=1.5', 'limit'],
      ['offset=-1', 'offset'],
      ['upcCode=123', 'upcCode'],
      ['sort=id', 'sort'],
    ])('400 con parámetro inválido: %s', async (query, field) => {
      const res = await asManager(http().get(`/products?${query}`)).expect(400);
      expect(errorBody(res).details?.[0].field).toBe(field);
    });

    it('filtra por UPC exacto (verificación de duplicados desde el Front)', async () => {
      const res = await asManager(http().get('/products?upcCode=010433218194')).expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.headers['x-total-count']).toBe('1');
    });

    it('devuelve el detalle de un producto', async () => {
      const res = await asManager(http().get('/products/1')).expect(200);
      expect((res.body as ProductDto).upcCode).toBe('795106933306');
    });

    it.each([
      ['inexistente', '99999', 404, 'PRODUCT_NOT_FOUND'],
      ['no numérico', 'abc', 400, 'INVALID_ID'],
      ['cero', '0', 400, 'INVALID_ID'],
      ['fuera de rango INTEGER', '9999999999', 400, 'INVALID_ID'],
    ])('detalle con id %s', async (_case, id, status, code) => {
      const res = await asManager(http().get(`/products/${id}`)).expect(status);
      expect(errorBody(res).code).toBe(code);
    });
  });

  describe('Permisos del manager (solo GET)', () => {
    it.each([
      ['POST /products', () => http().post('/products').send(VALID)],
      ['PUT /products/1', () => http().put('/products/1').send(VALID)],
      ['DELETE /products/1', () => http().delete('/products/1')],
      ['POST con cuerpo inválido', () => http().post('/products').send({})],
    ])('403 en %s', async (_case, build) => {
      const res = await asManager(build()).expect(403);
      expect(errorBody(res).code).toBe('FORBIDDEN');
    });

    it('401 en mutaciones sin token', async () => {
      await http().post('/products').send(VALID).expect(401);
      await http().delete('/products/1').expect(401);
    });
  });

  describe('Alta de productos (admin)', () => {
    let createdId: number;

    it('crea el producto con auditoría asignada por el backend', async () => {
      const before = Math.floor(Date.now() / 1000) * 1000;
      const res = await asAdmin(
        http().post('/products').send({
          upcCode: ' 000000000017 ',
          upcDescription: '  Producto de prueba  ',
          categoryCode: 'beb',
          subCategoryCode: 'beb-jug',
        }),
      ).expect(201);
      const product = res.body as ProductDto;
      createdId = product.id;

      expect(product).toMatchObject({
        upcCode: '000000000017',
        upcPrecisionLoss: false,
        upcDescription: 'Producto de prueba',
        categoryCode: 'BEB',
        subCategoryCode: 'BEB-JUG',
        addedBy: ADMIN.username,
        modifiedBy: ADMIN.username,
      });
      expect(product.dateAdded).toMatch(ISO_UTC);
      expect(product.updatedDate).toBe(product.dateAdded);
      expect(new Date(product.dateAdded).getTime()).toBeGreaterThanOrEqual(before);
    });

    it('409 si el UPC ya existe', async () => {
      const res = await asAdmin(http().post('/products').send(VALID)).expect(409);
      expect(errorBody(res)).toMatchObject({
        code: 'UPC_ALREADY_EXISTS',
        details: [{ field: 'upcCode' }],
      });
    });

    it.each([
      ['upcCode', { categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' }, 'upcCode es obligatorio'],
      [
        'categoryCode',
        { upcCode: '000000000020', subCategoryCode: 'BEB-JUG' },
        'categoryCode es obligatorio',
      ],
      [
        'subCategoryCode',
        { upcCode: '000000000020', categoryCode: 'BEB' },
        'subCategoryCode es obligatorio',
      ],
    ])('400 indicando el campo obligatorio faltante: %s', async (field, body, message) => {
      const res = await asAdmin(http().post('/products').send(body)).expect(400);
      expect(errorBody(res).details).toEqual([{ field, message }]);
    });

    it.each([
      ['UPC numérico (perdería ceros)', { ...VALID, upcCode: 12345678901 }, 'upcCode'],
      ['UPC de 11 dígitos', { ...VALID, upcCode: '12345678901' }, 'upcCode'],
      ['UPC con letras', { ...VALID, upcCode: '32871O122691' }, 'upcCode'],
      ['descripción > 255', { ...VALID, upcDescription: 'x'.repeat(256) }, 'upcDescription'],
      ['auditoría enviada por el cliente', { ...VALID, addedBy: 'otro' }, 'addedBy'],
      ['token en el cuerpo', { ...VALID, token: 'eyJ...' }, 'token'],
    ])('400: %s', async (_case, body, field) => {
      const res = await asAdmin(http().post('/products').send(body)).expect(400);
      expect(errorBody(res).details?.map((d) => d.field)).toContain(field);
    });

    it.each([
      [
        'Categoría inexistente',
        { ...VALID, categoryCode: 'XXX', subCategoryCode: 'XXX-YY' },
        'CATEGORY_NOT_FOUND',
      ],
      [
        'SubCategoría inexistente',
        { ...VALID, subCategoryCode: 'BEB-XXX' },
        'SUBCATEGORY_NOT_FOUND',
      ],
      [
        'SubCategoría de otra Categoría',
        { ...VALID, subCategoryCode: 'LAC-LEC' },
        'SUBCATEGORY_CATEGORY_MISMATCH',
      ],
    ])('400: %s', async (_case, body, code) => {
      const res = await asAdmin(
        http()
          .post('/products')
          .send({ ...body, upcCode: '000000000030' }),
      ).expect(400);
      expect(errorBody(res).code).toBe(code);
    });

    it('actualiza el producto conservando el alta y registrando la modificación', async () => {
      const original = (await asAdmin(http().get(`/products/${createdId}`))).body as ProductDto;
      const res = await asAdmin(
        http()
          .put(`/products/${createdId}`)
          .send({ upcCode: '000000000018', categoryCode: 'LAC', subCategoryCode: 'LAC-LEC' }),
      ).expect(200);
      const updated = res.body as ProductDto;

      expect(updated).toMatchObject({
        id: createdId,
        upcCode: '000000000018',
        upcDescription: null,
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: original.dateAdded,
        addedBy: ADMIN.username,
        modifiedBy: ADMIN.username,
      });
    });

    it('409 al actualizar con el UPC de otro producto y 200 conservando el propio', async () => {
      await asAdmin(
        http()
          .put(`/products/${createdId}`)
          .send({ ...VALID, upcCode: '795106933306' }),
      ).expect(409);
      await asAdmin(
        http()
          .put(`/products/${createdId}`)
          .send({ ...VALID, upcCode: '000000000018' }),
      ).expect(200);
    });

    it('404 al actualizar un producto inexistente', async () => {
      await asAdmin(http().put('/products/99999').send(VALID)).expect(404);
    });

    it('elimina el producto (204) y luego responde 404', async () => {
      await asAdmin(http().delete(`/products/${createdId}`)).expect(204);
      await asAdmin(http().get(`/products/${createdId}`)).expect(404);
      await asAdmin(http().delete(`/products/${createdId}`)).expect(404);
    });
  });

  describe('Integridad del UPC importado', () => {
    it('conserva la marca de pérdida de precisión si el UPC no cambia y la retira al corregirlo', async () => {
      // Único producto del CSV original con UPC en notación científica (Id 104: 4.24E+11).
      const found = await asAdmin(http().get('/products?upcCode=424000000000')).expect(200);
      const [imported] = found.body as ProductDto[];
      expect(imported.upcPrecisionLoss).toBe(true);
      const input = {
        upcCode: imported.upcCode,
        upcDescription: 'Queso Crema 200g (revisado)',
        categoryCode: imported.categoryCode,
        subCategoryCode: imported.subCategoryCode,
      };

      const keep = await asAdmin(http().put(`/products/${imported.id}`).send(input)).expect(200);
      expect((keep.body as ProductDto).upcPrecisionLoss).toBe(true);
      expect((keep.body as ProductDto).modifiedBy).toBe(ADMIN.username);
      expect((keep.body as ProductDto).dateAdded).toBe(imported.dateAdded);

      const fixed = await asAdmin(
        http()
          .put(`/products/${imported.id}`)
          .send({ ...input, upcCode: '424000000017' }),
      ).expect(200);
      expect((fixed.body as ProductDto).upcPrecisionLoss).toBe(false);
    });

    it('al eliminar un producto importado se conserva su trazabilidad', async () => {
      await asAdmin(http().delete('/products/2')).expect(204);
      const row = await app
        .get(PrismaService)
        .importRow.findFirstOrThrow({ where: { lineNumber: 3, batchId: 1 } });
      expect(row.productId).toBeNull();
      expect(row.rawLine).toContain('Leche Entera 1L');
    });
  });
});
