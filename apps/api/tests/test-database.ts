// Tests run against a separate database, so they never touch the development data.
export const TEST_DATABASE_NAME = 'orders_test';
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  `postgresql://orders:orders@localhost:5433/${TEST_DATABASE_NAME}`;
