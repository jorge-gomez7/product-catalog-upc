import { join } from 'node:path';

/**
 * URL de la base de datos de pruebas e2e. Por defecto, la misma instancia de
 * desarrollo con el sufijo `_test` en el nombre de la base. Nunca se ejecutan
 * pruebas destructivas sobre una base cuyo nombre no termine en `_test`.
 */
export function resolveTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return assertTestDatabase(process.env.TEST_DATABASE_URL);

  try {
    process.loadEnvFile(join(__dirname, '..', '..', '.env'));
  } catch {
    // Sin .env: se usa DATABASE_URL del entorno.
  }
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('Defina DATABASE_URL o TEST_DATABASE_URL para las pruebas e2e');

  const url = new URL(base);
  if (!url.pathname.endsWith('_test')) url.pathname = `${url.pathname}_test`;
  return assertTestDatabase(url.toString());
}

function assertTestDatabase(value: string): string {
  const name = new URL(value).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(
      `Por seguridad, la base de pruebas debe terminar en "_test" (recibido: ${name})`,
    );
  }
  return value;
}
