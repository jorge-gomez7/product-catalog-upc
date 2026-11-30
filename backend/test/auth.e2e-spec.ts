import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ADMIN,
  createTestApp,
  errorBody,
  loginAs,
  MANAGER,
  resetDatabase,
  seedUsers,
} from './support/test-app';

const b64url = (value: object | string) =>
  Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

function signToken(header: object, payload: object, secret: string, alg = 'sha256'): string {
  const unsigned = `${b64url(header)}.${b64url(payload)}`;
  const signature = createHmac(alg, secret).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
}

describe('Autenticación y autorización (e2e)', () => {
  let app: INestApplication<App>;
  let secret: string;
  const now = () => Math.floor(Date.now() / 1000);

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
    await seedUsers(app);
    secret = app.get(ConfigService).getOrThrow<string>('JWT_SECRET');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/login', () => {
    it('emite un JWT HS256 con rol y expiración de 1 hora', async () => {
      const res = await request(app.getHttpServer()).post('/auth/login').send(ADMIN).expect(200);
      const body = res.body as { accessToken: string; tokenType: string; expiresIn: number };

      expect(body.tokenType).toBe('Bearer');
      expect(body.expiresIn).toBe(3600);

      const [header, payload] = body.accessToken
        .split('.')
        .slice(0, 2)
        .map(
          (part) =>
            JSON.parse(Buffer.from(part, 'base64url').toString()) as Record<string, unknown>,
        );
      expect(header.alg).toBe('HS256');
      expect(payload).toMatchObject({ username: ADMIN.username, role: 'admin' });
      expect((payload.exp as number) - (payload.iat as number)).toBe(3600);
      expect(JSON.stringify(payload)).not.toContain(ADMIN.password);
    });

    it('acepta el usuario sin distinguir mayúsculas ni espacios', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: '  MANAGER@prueba.local ', password: MANAGER.password })
        .expect(200);
    });

    it('no permite enumerar usuarios: misma respuesta para usuario inexistente y clave incorrecta', async () => {
      const unknown = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: 'nadie@prueba.local', password: 'Admin123!' })
        .expect(401);
      const wrong = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: ADMIN.username, password: 'incorrecta' })
        .expect(401);

      for (const res of [unknown, wrong]) {
        expect(errorBody(res).code).toBe('INVALID_CREDENTIALS');
        expect(errorBody(res).message).toBe('Usuario o contraseña incorrectos');
      }
    });

    it('valida los campos obligatorios (400)', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: ADMIN.username })
        .expect(400);
      expect(errorBody(res).details).toEqual([
        { field: 'password', message: 'password es obligatorio' },
      ]);
    });

    it('rechaza el login por GET con credenciales en la URL (405)', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/login?username=admin@prueba.local&password=Admin123!')
        .expect(405);
      expect(res.headers.allow).toBe('POST');
      expect(JSON.stringify(res.body)).not.toContain('Admin123!');
    });
  });

  describe('Validación del token', () => {
    it('GET /auth/me devuelve el usuario autenticado', async () => {
      const token = await loginAs(app, MANAGER);
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body).toEqual({ id: 2, username: MANAGER.username, role: 'manager' });
    });

    it.each([
      ['sin cabecera', undefined, 'MISSING_TOKEN'],
      ['esquema distinto de Bearer', 'Basic abc', 'MISSING_TOKEN'],
      ['token mal formado', 'Bearer no-es-un-jwt', 'MISSING_TOKEN'],
      ['firma inválida', 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.firma', 'INVALID_TOKEN'],
    ])('401 %s', async (_case, header, code) => {
      const req = request(app.getHttpServer()).get('/products');
      if (header) void req.set('Authorization', header);
      const res = await req.expect(401);
      expect(errorBody(res).code).toBe(code);
    });

    const validPayload = () => ({
      sub: '1',
      username: ADMIN.username,
      role: 'admin',
      iat: now(),
      exp: now() + 600,
    });

    it('401 con token expirado', async () => {
      const token = signToken(
        { alg: 'HS256', typ: 'JWT' },
        { ...validPayload(), exp: now() - 10 },
        secret,
      );
      const res = await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
      expect(errorBody(res).code).toBe('TOKEN_EXPIRED');
    });

    it('401 con token sin expiración (exp obligatorio)', async () => {
      const noExp: Record<string, unknown> = validPayload();
      delete noExp.exp;
      const token = signToken({ alg: 'HS256', typ: 'JWT' }, noExp, secret);
      await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('401 con algoritmo distinto de HS256 aunque la firma sea válida (HS512)', async () => {
      const token = signToken({ alg: 'HS512', typ: 'JWT' }, validPayload(), secret, 'sha512');
      await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('401 con alg "none" (token sin firma)', async () => {
      const token = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(validPayload())}.`;
      await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });

    it('401 al escalar privilegios alterando el rol del token de un manager', async () => {
      const token = await loginAs(app, MANAGER);
      const [header, payload, signature] = token.split('.');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as object;
      const forged = `${header}.${b64url({ ...claims, role: 'admin' })}.${signature}`;
      await request(app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${forged}`)
        .send({})
        .expect(401);
    });

    it('401 con un rol desconocido aunque la firma sea válida', async () => {
      const token = signToken(
        { alg: 'HS256', typ: 'JWT' },
        { ...validPayload(), role: 'root' },
        secret,
      );
      await request(app.getHttpServer())
        .get('/products')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });
});
