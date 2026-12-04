// Defaults match docker-compose.yml, so no .env file is needed locally (D-21).
export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://orders:orders@localhost:5433/orders',
  apiPort: Number(process.env.API_PORT ?? 3001),
};
