import type { Queryable } from '../ports/database';

/** First row of a query, or null when there is none. */
export async function maybeRow<T extends object>(
  db: Queryable,
  text: string,
  values: unknown[] = [],
): Promise<T | null> {
  const { rows } = await db.query<T>(text, values);
  return rows[0] ?? null;
}

/** Every row of a query. */
export async function rowsOf<T extends object>(
  db: Queryable,
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  const { rows } = await db.query<T>(text, values);
  return rows;
}
