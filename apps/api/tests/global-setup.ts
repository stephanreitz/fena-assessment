import { execSync } from 'node:child_process';
import { createDb } from '../src/db';
import { seed } from '../prisma/seed-data';
import { TEST_DATABASE_NAME, TEST_DATABASE_URL } from './test-database';

// Runs once before all tests: creates the test database if needed, applies the migrations and
// loads a fresh copy of the seed, so every run starts from the same known data.
export default async function setup() {
  const adminUrl = new URL(TEST_DATABASE_URL);
  adminUrl.pathname = '/postgres';
  const admin = createDb(adminUrl.toString());
  try {
    const found = await admin.$queryRaw<{ exists: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ${TEST_DATABASE_NAME}) AS "exists"`;
    if (!found[0]?.exists) {
      await admin.$executeRawUnsafe(`CREATE DATABASE "${TEST_DATABASE_NAME}"`);
    }
  } finally {
    await admin.$disconnect();
  }

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });

  const db = createDb(TEST_DATABASE_URL);
  try {
    const tables = await db.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    const names = tables.map((table) => `"${table.tablename}"`).join(', ');
    await db.$executeRawUnsafe(`TRUNCATE ${names} RESTART IDENTITY CASCADE`);
    await seed(db);
  } finally {
    await db.$disconnect();
  }
}
