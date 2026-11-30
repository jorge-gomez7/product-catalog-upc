import { buildCorsOptions } from './cors';

describe('buildCorsOptions', () => {
  it('"*" permite cualquier origen, sin credenciales', () => {
    const options = buildCorsOptions('*');
    expect(options.origin).toBe('*');
    expect(options.credentials).toBe(false);
  });

  it('una lista configura una allowlist', () => {
    expect(buildCorsOptions('http://localhost:3001,https://app.example.com').origin).toEqual([
      'http://localhost:3001',
      'https://app.example.com',
    ]);
  });

  it('vacío deshabilita CORS', () => {
    expect(buildCorsOptions('').origin).toBe(false);
  });

  it('expone X-Total-Count y X-Request-Id y admite la cabecera Authorization', () => {
    const options = buildCorsOptions('*');
    expect(options.exposedHeaders).toEqual(['X-Request-Id', 'X-Total-Count']);
    expect(options.allowedHeaders).toContain('Authorization');
  });
});
