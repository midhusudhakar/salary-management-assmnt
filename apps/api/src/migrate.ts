import { readdir, readFile } from 'node:fs/promises';
import { pool } from './db.js';

const folder = new URL('../migrations/', import.meta.url);
const client = await pool.connect();

try {
  // Only one copy of the app can migrate at a time; the others wait here.
  await client.query('SELECT pg_advisory_lock(1)');
  await client.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)');
  const { rows } = await client.query<{ name: string }>('SELECT name FROM migrations');
  const done = new Set(rows.map((row) => row.name));

  for (const file of (await readdir(folder)).sort()) {
    if (done.has(file)) continue;
    const sql = await readFile(new URL(file, folder), 'utf8');
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
    await client.query('COMMIT');
    console.log(`Applied ${file}`);
  }
  console.log('Database is up to date');
} finally {
  // Closing the connection also undoes an unfinished migration and frees the lock.
  client.release(true);
  await pool.end();
}
