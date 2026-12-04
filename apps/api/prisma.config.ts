import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Same default as docker-compose.yml, so no .env file is needed locally (D-21).
    url: process.env.DATABASE_URL ?? 'postgresql://orders:orders@localhost:5433/orders',
  },
});
