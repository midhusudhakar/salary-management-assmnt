import pg from 'pg';

// Return dates as 'YYYY-MM-DD', and money and ids as numbers instead of strings.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

// Without DATABASE_URL, use the PostgreSQL inside our own container.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://salary@127.0.0.1:5432/postgres',
});

/** Runs several statements as one: either all of them are saved, or none. */
export async function transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let failed = true;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    failed = false;
    return result;
  } finally {
    client.release(failed); // closing a failed connection also undoes its changes
  }
}
