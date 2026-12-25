import express, { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from './db.js';
import { AppError } from './errors.js';
import { checkImport, UnusableFile, type RowError } from './import-file.js';
import { insightsCache } from './insights.js';
import { queueImport } from './queue.js';

const SELECT = `
  SELECT id, file_name AS "fileName", status, total_rows AS "totalRows", imported_rows AS "importedRows", errors
  FROM imports`;

export const imports = Router();

// Saves the file and answers at once. A worker does the rest.
imports.post('/', express.text({ type: 'text/csv', limit: '5mb' }), async (req, res) => {
  const { fileName } = z.object({ fileName: z.string().trim().min(1).max(200).default('employees.csv') }).parse(req.query);
  // A zero byte means that this is not text, but for example an Excel file.
  if (typeof req.body !== 'string' || !req.body.trim() || req.body.includes('\0')) {
    throw new AppError(422, 'Send a CSV file that is not empty');
  }
  const { rows } = await pool.query('INSERT INTO imports (file_name, content) VALUES ($1, $2) RETURNING id', [fileName, req.body]);
  await queueImport(rows[0].id);
  res.status(202).json(await findImport(rows[0].id));
});

imports.get('/:id', async (req, res) => {
  res.json(await findImport(z.object({ id: z.uuid() }).parse(req.params).id));
});

async function findImport(id: string) {
  const { rows } = await pool.query(`${SELECT} WHERE id = $1`, [id]);
  if (!rows[0]) throw new AppError(404, 'Import not found');
  return rows[0];
}

/**
 * The worker calls this. The employees and the result are saved in one transaction, so if the worker
 * crashes half way nothing was imported, and the next attempt starts clean. Nobody is added twice.
 */
export async function runImport(id: string): Promise<void> {
  const imported = await transaction(async (client) => {
    const { rows } = await client.query(`SELECT content FROM imports WHERE id = $1 AND status = 'queued' FOR UPDATE`, [id]);
    if (!rows[0]) return 0; // another worker already finished it

    const countries = await client.query('SELECT code, name FROM countries');
    let file: ReturnType<typeof checkImport>;
    try {
      file = checkImport(rows[0].content, countries.rows);
    } catch (error) {
      if (!(error instanceof UnusableFile)) throw error; // the queue tries again
      await client.query(FINISH, [id, 'failed', 0, 0, JSON.stringify([{ row: 0, message: error.message }])]);
      return 0;
    }

    const column = (key: keyof (typeof file.valid)[number]['employee']) => file.valid.map(({ employee }) => employee[key]);
    const added = await client.query<{ email: string }>(
      `WITH added AS (
         INSERT INTO employees
           (full_name, email, job_title, department, country_code, employment_type, salary, hire_date)
         SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[],
                              $5::text[], $6::text[], $7::numeric[], $8::date[])
         ON CONFLICT DO NOTHING -- skips an email address that is already in use
         RETURNING id, email, salary, country_code
       ), history AS (
         INSERT INTO salary_changes (employee_id, salary, currency, reason)
         SELECT a.id, a.salary, c.currency, 'Starting salary'
         FROM added a JOIN countries c ON c.code = a.country_code
       )
       SELECT email FROM added`,
      [
        column('fullName'), column('email'), column('jobTitle'), column('department'),
        column('countryCode'), column('employmentType'), column('salary'), column('hireDate'),
      ],
    );

    const addedEmails = new Set(added.rows.map((row) => row.email));
    const inUse: RowError[] = file.valid
      .filter(({ employee }) => !addedEmails.has(employee.email))
      .map(({ row }) => ({ row, message: 'email: Is already in use' }));
    const errors = [...file.errors, ...inUse].sort((a, b) => a.row - b.row);
    await client.query(FINISH, [id, 'completed', file.total, addedEmails.size, JSON.stringify(errors)]);
    return addedEmails.size;
  });
  if (imported > 0) await insightsCache.clear();
}

const FINISH = `
  UPDATE imports SET status = $2, total_rows = $3, imported_rows = $4, errors = $5, content = NULL, finished_at = now()
  WHERE id = $1 AND status = 'queued'`;

/** Called when every attempt has failed, so HR doesn't wait forever. */
export async function giveUp(id: string): Promise<void> {
  const message = 'Something went wrong and nothing was imported. Please try again.';
  await pool.query(FINISH, [id, 'failed', 0, 0, JSON.stringify([{ row: 0, message }])]);
}

/** Queues imports that have waited too long, for example because Redis was away when they arrived. */
export async function queueForgotten(): Promise<void> {
  const { rows } = await pool.query(
    `SELECT id FROM imports WHERE status = 'queued' AND created_at < now() - interval '1 minute' LIMIT 100`,
  );
  for (const { id } of rows) await queueImport(id);
}
