import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './tests/test-database.ts';

export default defineConfig({
  test: {
    globalSetup: ['./tests/global-setup.ts'],
    env: { DATABASE_URL: TEST_DATABASE_URL },
    // One shared test database: files run one after the other.
    fileParallelism: false,
  },
});
