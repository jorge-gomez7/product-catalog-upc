import { resolveTestDatabaseUrl } from './test-database';

// Se ejecuta antes de cada archivo de pruebas e2e, antes de importar la aplicación.
process.env.DATABASE_URL = resolveTestDatabaseUrl();
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS = 'http://localhost:3001';
// Límite alto por defecto; rate-limit.e2e-spec.ts lo reduce para probarlo.
process.env.LOGIN_RATE_LIMIT = '1000';
