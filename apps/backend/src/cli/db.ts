import { createDatabase, recreateDatabase } from '../core/adapters/postgres-database';
import { config } from '../config';
import { migrate } from '../core/persistence/migrate';
import { seed, seedIfEmpty } from '../../seed/seed-data';

// Database commands used by the npm scripts (`db:setup`, `db:reset`).
//   setup: apply pending migrations, then load the demo data only if the database is empty.
//   reset: drop and recreate the database, apply every migration, load the demo data.
const command = process.argv[2];

async function setup(): Promise<void> {
  const db = createDatabase(config.databaseUrl);
  try {
    const applied = await migrate(db);
    console.log(
      applied.length > 0 ? `Applied migrations: ${applied.join(', ')}` : 'Schema is up to date.',
    );
    const seeded = await seedIfEmpty(db);
    console.log(seeded ? 'Initial data loaded.' : 'Database already has data; seed skipped.');
  } finally {
    await db.close();
  }
}

async function reset(): Promise<void> {
  await recreateDatabase(config.databaseUrl);
  const db = createDatabase(config.databaseUrl);
  try {
    await migrate(db);
    await seed(db);
    console.log('Database recreated, migrated and seeded.');
  } finally {
    await db.close();
  }
}

const commands: Record<string, () => Promise<void>> = { setup, reset };
const run = commands[command ?? ''];
if (!run) {
  console.error(`Usage: tsx src/cli/db.ts <${Object.keys(commands).join('|')}>`);
  process.exit(1);
}
await run();
