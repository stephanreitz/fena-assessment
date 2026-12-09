import pg from 'pg';
import type { QueryResult as PgQueryResult } from 'pg';
import { UniqueViolationError, type Database, type Queryable, type Row } from '../ports/database';

const UNIQUE_VIOLATION = '23505';

type RunQuery = (text: string, values?: unknown[]) => Promise<PgQueryResult>;

function translateError(error: unknown): unknown {
  if (error instanceof Error && 'code' in error && error.code === UNIQUE_VIOLATION) {
    return new UniqueViolationError(error.message, { cause: error });
  }
  return error;
}

function toQueryable(run: RunQuery): Queryable {
  return {
    async query<T extends object = Row>(text: string, values?: readonly unknown[]) {
      try {
        const result = await run(text, values as unknown[] | undefined);
        return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
      } catch (error) {
        throw translateError(error);
      }
    },
  };
}

/** PostgreSQL adapter for the `Database` port, built on `pg` with explicit SQL. */
export function createDatabase(connectionString: string): Database {
  const pool = new pg.Pool({ connectionString });
  const pooled = toQueryable((text, values) => pool.query(text, values));

  return {
    query: pooled.query,
    async transaction(work) {
      const client = await pool.connect();
      let broken = false;
      try {
        await client.query('BEGIN');
        const result = await work(toQueryable((text, values) => client.query(text, values)));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch {
          broken = true; // the connection is unusable: drop it instead of returning it to the pool
        }
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}

/**
 * Drops and recreates the database named in `url`. The admin connection goes to the
 * `postgres` maintenance database. Used by `db:reset` and by the test setup.
 */
export async function recreateDatabase(url: string): Promise<void> {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`Refusing to recreate database with unsafe name: ${name}`);
  }

  const admin = new URL(url);
  admin.pathname = '/postgres';
  const db = createDatabase(admin.toString());
  try {
    await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await db.query(`CREATE DATABASE "${name}"`);
  } finally {
    await db.close();
  }
}
