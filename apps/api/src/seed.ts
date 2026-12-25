import { readFile } from 'node:fs/promises';
import { pool } from './db.js';
import { generateEmployees, type SeedEmployee } from './seed-data.js';

const COUNT = 10_000;
const reset = process.argv.includes('--reset');

const readNames = async (file: string) =>
  (await readFile(new URL(`../seed/${file}`, import.meta.url), 'utf8')).split('\n').map((name) => name.trim()).filter(Boolean);

const started = performance.now();
const client = await pool.connect();

try {
  // Everything happens in one transaction: if seeding fails half way, the database is still fresh.
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(2)'); // one container seeds, the others wait
  if (reset) await client.query('TRUNCATE employees, seed_runs RESTART IDENTITY');

  const { rows } = await client.query<{ fresh: boolean }>(
    'SELECT NOT EXISTS (SELECT 1 FROM seed_runs) AND NOT EXISTS (SELECT 1 FROM employees) AS fresh',
  );
  if (rows[0]!.fresh) {
    const employees = generateEmployees(COUNT, await readNames('first_names.txt'), await readNames('last_names.txt'));
    const column = (key: keyof SeedEmployee) => employees.map((employee) => employee[key]);

    // One statement with one array per column, instead of 10,000 separate inserts.
    await client.query(
      `INSERT INTO employees
         (full_name, email, job_title, department, country_code, employment_type, salary, hire_date)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[],
                            $5::text[], $6::text[], $7::numeric[], $8::date[])`,
      [
        column('fullName'),
        column('email'),
        column('jobTitle'),
        column('department'),
        column('countryCode'),
        column('employmentType'),
        column('salary'),
        column('hireDate'),
      ],
    );
    await client.query('INSERT INTO seed_runs (employee_count) VALUES ($1)', [COUNT]);
  }
  await client.query('COMMIT');

  if (rows[0]!.fresh) {
    await client.query('ANALYZE employees'); // fresh statistics, so the first queries are fast
    console.log(`Seeded ${COUNT} employees in ${Math.round(performance.now() - started)} ms`);
  } else {
    console.log('Not a fresh database, nothing seeded');
  }
} finally {
  client.release(true);
  await pool.end();
}
