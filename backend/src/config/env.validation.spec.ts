import { validateEnv } from './env.validation';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('validateEnv', () => {
  it('aplica valores predeterminados seguros', () => {
    const env = validateEnv(validEnv);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.JWT_EXPIRES_IN).toBe('1h');
    expect(env.CORS_ORIGINS).toBe('*');
    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('convierte PORT y SWAGGER_ENABLED desde texto', () => {
    const env = validateEnv({ ...validEnv, PORT: '4000', SWAGGER_ENABLED: 'true' });

    expect(env.PORT).toBe(4000);
    expect(env.SWAGGER_ENABLED).toBe(true);
  });

  it.each([
    ['JWT_SECRET ausente', { JWT_SECRET: undefined }],
    ['JWT_SECRET vacío', { JWT_SECRET: '' }],
    ['JWT_SECRET del .env.example original', { JWT_SECRET: 'cambia-este-secreto' }],
    ['DATABASE_URL no PostgreSQL', { DATABASE_URL: 'mysql://localhost/db' }],
    ['JWT_EXPIRES_IN inválido', { JWT_EXPIRES_IN: 'never' }],
    ['PORT fuera de rango', { PORT: '70000' }],
    ['NODE_ENV desconocido', { NODE_ENV: 'staging' }],
    ['CORS_ORIGINS mezclando comodín y lista', { CORS_ORIGINS: '*,http://localhost:3001' }],
    ['CORS_ORIGINS con comodín parcial', { CORS_ORIGINS: 'https://*.example.com' }],
    ['CORS_ORIGINS sin esquema http(s)', { CORS_ORIGINS: 'localhost:3001' }],
    ['TRUST_PROXY arbitrario', { TRUST_PROXY: 'true' }],
  ])('rechaza la configuración: %s', (_case, override) => {
    expect(() => validateEnv({ ...validEnv, ...override })).toThrow(
      'Configuración de entorno inválida',
    );
  });

  it.each(['loopback', 'uniquelocal', 'loopback,10.0.0.0/8', 'false'])(
    'acepta TRUST_PROXY = %s',
    (value) => {
      expect(validateEnv({ ...validEnv, TRUST_PROXY: value }).TRUST_PROXY).toBe(value);
    },
  );

  it('acepta una lista de orígenes CORS separada por comas', () => {
    const env = validateEnv({
      ...validEnv,
      CORS_ORIGINS: 'http://localhost:3001, https://catalogo.example.com',
    });

    expect(env.CORS_ORIGINS).toBe('http://localhost:3001,https://catalogo.example.com');
  });
});
