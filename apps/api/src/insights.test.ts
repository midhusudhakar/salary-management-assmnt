import type pg from 'pg';
import { afterAll, afterEach, beforeEach, expect, test } from 'vitest';
import { pool } from './db.js';
import { countryStats, jobTitleStats, payGaps } from './insights.js';

// The logic is SQL, so these tests use the real database. Each test runs in a transaction that is
// rolled back: it starts with no employees and leaves your data exactly as it was.
let db: pg.PoolClient;

beforeEach(async () => {
  db = await pool.connect();
  await db.query('BEGIN');
  await db.query('DELETE FROM employees');
});
afterEach(async () => {
  await db.query('ROLLBACK');
  db.release();
});
afterAll(() => pool.end());

let count = 0;
const hire = (countryCode: string, jobTitle: string, salary: number, deleted = false) =>
  db.query(
    `INSERT INTO employees
       (full_name, email, job_title, department, country_code, employment_type, salary, hire_date, deleted_at)
     VALUES ('Test Person', $1, $2, 'Data', $3, 'full_time', $4, '2024-01-01', $5)`,
    [`test${++count}@example.com`, jobTitle, countryCode, salary, deleted ? new Date() : null],
  );

test('calculates minimum, maximum, average and median per country', async () => {
  for (const salary of [100, 200, 300, 1_000]) await hire('IN', 'Analyst', salary);
  await hire('US', 'Analyst', 50);

  expect(await countryStats(db)).toMatchObject([
    { code: 'IN', currency: 'INR', headcount: 4, min: 100, max: 1_000, average: 400, median: 250 },
    { code: 'US', currency: 'USD', headcount: 1, min: 50, max: 50, average: 50, median: 50 },
  ]);
});

test('calculates the average for a job title in one country only', async () => {
  await hire('IN', 'Analyst', 100);
  await hire('IN', 'Analyst', 300);
  await hire('IN', 'Designer', 900);
  await hire('US', 'Analyst', 5_000);

  expect(await jobTitleStats(db, 'IN')).toMatchObject([
    { jobTitle: 'Designer', headcount: 1, average: 900 },
    { jobTitle: 'Analyst', headcount: 2, average: 200 },
  ]);
});

test('leaves deleted employees out', async () => {
  await hire('IN', 'Analyst', 100);
  await hire('IN', 'Analyst', 900, true);
  expect(await countryStats(db)).toMatchObject([{ headcount: 1, average: 100 }]);
});

test('finds the largest pay gap, and skips groups of fewer than five', async () => {
  for (const salary of [100, 100, 100, 100, 60]) await hire('IN', 'Analyst', salary);
  await hire('US', 'Analyst', 1);
  await hire('US', 'Analyst', 1_000);

  const gaps = await payGaps(db);
  expect(gaps).toHaveLength(5);
  expect(gaps[0]).toMatchObject({ salary: 60, peerMedian: 100, gapPercent: -40 });
});
