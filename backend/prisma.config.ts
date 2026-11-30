import { defineConfig } from 'prisma/config';

// Carga backend/.env si existe (API nativa de Node, sin dependencia de dotenv).
// En contenedores o CI las variables llegan directamente por el entorno.
try {
  process.loadEnvFile();
} catch {
  // Sin archivo .env: se usan las variables del entorno del proceso.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
