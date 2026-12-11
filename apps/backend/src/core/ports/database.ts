/** A row as returned by the driver: column name → value. */
export type Row = Record<string, unknown>;

export type QueryResult<T> = {
  rows: T[];
  rowCount: number;
};

/** Anything that can run SQL: the database itself or an open transaction. */
export interface Queryable {
  query<T extends object = Row>(text: string, values?: readonly unknown[]): Promise<QueryResult<T>>;
}

/** Database port used by the use cases. Drivers live in `adapters/`; the SQL lives in `persistence/`. */
export interface Database extends Queryable {
  /** Runs `work` in one transaction: commits when it returns, rolls back when it throws. */
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** A write broke a unique constraint. Adapters translate their driver error into this one. */
export class UniqueViolationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'UniqueViolationError';
  }
}
