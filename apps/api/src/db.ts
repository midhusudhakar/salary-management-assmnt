import pg from 'pg';

// Return dates as 'YYYY-MM-DD', and money and ids as numbers instead of strings.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://salary:salary@localhost:5433/salary',
});
