import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsNotEmpty, IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { Public } from '../src/auth/decorators/public.decorator';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';
import type { ErrorResponseBody } from '../src/common/all-exceptions.filter';

const errorBody = (res: request.Response): ErrorResponseBody => res.body as ErrorResponseBody;

class ProbeDto {
  @IsString()
  @IsNotEmpty()
  name!: string;
}

/** Controlador exclusivo de pruebas para ejercitar la configuración transversal. */
@Public()
@Controller('__probe')
class ProbeController {
  @Get('boom')
  boom(): never {
    throw new Error('SELECT * FROM secret_table -- detalle interno');
  }

  @Post('validate')
  validate(@Body() dto: ProbeDto): ProbeDto {
    return dto;
  }
}

describe('Seguridad base de la API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('se conecta a PostgreSQL', async () => {
    const prisma = app.get(PrismaService);
    await expect(prisma.$queryRaw`SELECT 1 AS ok`).resolves.toEqual([{ ok: 1 }]);
  });

  it('aplica cabeceras de seguridad (helmet) y oculta X-Powered-By', async () => {
    const res = await request(app.getHttpServer()).get('/__probe/boom');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('genera un X-Request-Id y respeta uno entrante con formato seguro', async () => {
    const generated = await request(app.getHttpServer()).get('/no-existe');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const provided = await request(app.getHttpServer())
      .get('/no-existe')
      .set('X-Request-Id', 'trace-12345678');
    expect(provided.headers['x-request-id']).toBe('trace-12345678');

    const unsafe = await request(app.getHttpServer())
      .get('/no-existe')
      .set('X-Request-Id', '<script>alert(1)</script>');
    expect(unsafe.headers['x-request-id']).not.toContain('<');
  });

  it('responde 404 con formato uniforme sin reflejar la query string', async () => {
    const res = await request(app.getHttpServer()).get(
      '/no-existe?username=admin&password=Secreta123',
    );

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      code: 'ROUTE_NOT_FOUND',
      path: '/no-existe',
    });
    expect(errorBody(res).timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    expect(JSON.stringify(res.body)).not.toContain('Secreta123');
  });

  it('oculta el detalle técnico de errores inesperados (500) y devuelve requestId', async () => {
    const res = await request(app.getHttpServer()).get('/__probe/boom');

    expect(res.status).toBe(500);
    expect(errorBody(res).code).toBe('INTERNAL_ERROR');
    expect(errorBody(res).requestId).toBe(res.headers['x-request-id']);
    expect(JSON.stringify(res.body)).not.toMatch(/secret_table|SELECT|stack/i);
  });

  it('valida la entrada con errores por campo (400)', async () => {
    const res = await request(app.getHttpServer()).post('/__probe/validate').send({});

    expect(res.status).toBe(400);
    expect(errorBody(res).code).toBe('VALIDATION_ERROR');
    expect(errorBody(res).details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'name' })]),
    );
  });

  it('rechaza campos no declarados en el DTO (p. ej. token en el body)', async () => {
    const res = await request(app.getHttpServer())
      .post('/__probe/validate')
      .send({ name: 'ok', token: 'eyJhbGciOi...' });

    expect(res.status).toBe(400);
    expect(errorBody(res).details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'token' })]),
    );
  });

  it('CORS: permite cualquier origen sin credenciales y expone X-Total-Count', async () => {
    const preflight = await request(app.getHttpServer())
      .options('/__probe/validate')
      .set('Origin', 'https://cualquier-origen.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('*');
    expect(preflight.headers['access-control-allow-credentials']).toBeUndefined();
    expect(preflight.headers['access-control-allow-headers']).toContain('Authorization');

    const simple = await request(app.getHttpServer())
      .get('/no-existe')
      .set('Origin', 'https://otro.example.com');
    expect(simple.headers['access-control-allow-origin']).toBe('*');
    expect(simple.headers['access-control-expose-headers']).toContain('X-Total-Count');
  });
});
