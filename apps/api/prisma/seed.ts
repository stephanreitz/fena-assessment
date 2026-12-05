import { createDb } from '../src/db';
import { seedIfEmpty } from './seed-data';

const db = createDb();
try {
  const seeded = await seedIfEmpty(db);
  console.log(seeded ? 'Initial data loaded.' : 'Database already has data; seed skipped.');
} finally {
  await db.$disconnect();
}
