import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { Client } from 'pg';
import { resolveTestDatabaseUrl } from './test-database';

/** Crea (si no existe) la base de pruebas y aplica las migraciones. */
export default async function globalSetup(): Promise<void> {
  const testUrl = resolveTestDatabaseUrl();
  const databaseName = new URL(testUrl).pathname.slice(1);

  const maintenanceUrl = new URL(testUrl);
  maintenanceUrl.pathname = '/postgres';
  const client = new Client({ connectionString: maintenanceUrl.toString() });
  await client.connect();
  try {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      databaseName,
    ]);
    if (exists.rowCount === 0) {
      // El nombre proviene de configuración local validada (sufijo _test).
      await client.query(`CREATE DATABASE "${databaseName.replace(/"/g, '')}"`);
    }
  } finally {
    await client.end();
  }

  execSync('npx prisma migrate deploy', {
    cwd: join(__dirname, '..', '..'),
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'ignore',
  });
}
