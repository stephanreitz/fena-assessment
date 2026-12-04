import { buildApp } from './app';
import { config } from './config';
import { createDb } from './db';

const db = createDb();
const app = buildApp({ db, logger: true });

// Restarts and deployments send SIGTERM: stop accepting requests, finish the running ones.
async function shutdown() {
  await app.close();
  await db.$disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: config.apiPort, host: '127.0.0.1' });
