import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './support/test-app';

describe('Healthcheck (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('200 sin autenticación cuando la API y PostgreSQL están disponibles', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('503 sin detalles internos cuando la base de datos no responde', async () => {
    const prisma = app.get(PrismaService);
    const spy = jest
      .spyOn(prisma, '$queryRaw')
      .mockRejectedValueOnce(new Error('ECONNREFUSED db:5432'));

    const res = await request(app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toEqual({ status: 'error', database: 'down' });
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|5432|db/i);
    spy.mockRestore();
  });
});
