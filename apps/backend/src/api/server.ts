import { createDatabase } from '../core/adapters/postgres-database';
import { config } from '../config';
import { buildApp } from './app';

// Composition root for the HTTP API: the PostgreSQL adapter is wired in here, nowhere else.
const db = createDatabase(config.databaseUrl);
const app = buildApp({ db, logger: true });

// Restarts and deployments send SIGTERM: stop accepting requests, finish the running ones.
async function shutdown() {
  await app.close();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.apiPort, host: '127.0.0.1' });
