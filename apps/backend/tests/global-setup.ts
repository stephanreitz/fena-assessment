import { createDatabase, recreateDatabase } from '../src/core/adapters/postgres-database';
import { migrate } from '../src/core/persistence/migrate';
import { seed } from '../seed/seed-data';
import { TEST_DATABASE_URL } from './test-database';

// Runs once before all tests: a fresh test database with every migration and the seed, so each run
// starts from the same known data. The database is dropped first, so leftovers never leak in.
export default async function setup() {
  await recreateDatabase(TEST_DATABASE_URL);

  const db = createDatabase(TEST_DATABASE_URL);
  try {
    await migrate(db);
    await seed(db);
  } finally {
    await db.close();
  }
}
