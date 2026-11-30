import './support/low-rate-limit';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { ADMIN, createTestApp, errorBody, resetDatabase, seedUsers } from './support/test-app';

describe('Rate limiting del login (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
    await seedUsers(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde 429 al superar el límite de intentos y no afecta a otras rutas', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: ADMIN.username, password: 'incorrecta' });

    for (let i = 0; i < 3; i++) await attempt().expect(401);

    const blocked = await attempt().expect(429);
    expect(errorBody(blocked).code).toBe('TOO_MANY_REQUESTS');
    expect(blocked.headers['retry-after']).toBeDefined();

    // Incluso con credenciales válidas, mientras dure la ventana.
    await request(app.getHttpServer()).post('/auth/login').send(ADMIN).expect(429);

    // El límite aplica solo al login.
    await request(app.getHttpServer()).get('/products').expect(401);
  });

  it('detrás del BFF (proxy de confianza) aplica el límite por IP del cliente final', async () => {
    const attemptFrom = (ip: string) =>
      request(app.getHttpServer())
        .post('/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ username: ADMIN.username, password: 'incorrecta' });

    for (let i = 0; i < 3; i++) await attemptFrom('203.0.113.10').expect(401);
    await attemptFrom('203.0.113.10').expect(429);

    // Otro cliente detrás del mismo servidor de Next.js no queda bloqueado.
    await attemptFrom('203.0.113.11').expect(401);
  });
});
