import { Router } from 'express';
import { pool } from './db.js';
import { AppError } from './errors.js';
import { DEPARTMENTS, idParam, listQuery } from './validation.js';

const SELECT = `
  SELECT e.id, e.full_name AS "fullName", e.email, e.job_title AS "jobTitle", e.department,
         e.country_code AS "countryCode", c.name AS "countryName", c.currency,
         e.employment_type AS "employmentType", e.salary, e.hire_date AS "hireDate", e.version
  FROM employees e JOIN countries c ON c.code = e.country_code`;

// Only these can end up in ORDER BY. Salaries sort by value in USD, because 1 rupee is not 1 euro.
const SORT = { fullName: 'e.full_name', salary: 'e.salary * c.usd_rate', hireDate: 'e.hire_date' };

export const employees = Router();

employees.get('/', async (req, res) => {
  const query = listQuery.parse(req.query);
  const search = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`;
  const params = [search, query.country ?? null, query.department ?? null];
  const where = `
    WHERE e.deleted_at IS NULL
      AND (e.full_name ILIKE $1 OR e.email ILIKE $1)
      AND ($2::text IS NULL OR e.country_code = $2)
      AND ($3::text IS NULL OR e.department = $3)`;

  const [page, count] = await Promise.all([
    pool.query(
      // Sorting by id as well keeps the order stable, so nobody shows up on two pages.
      `${SELECT} ${where} ORDER BY ${SORT[query.sort]} ${query.order}, e.id LIMIT $4 OFFSET $5`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    ),
    pool.query(`SELECT count(*) AS total FROM employees e ${where}`, params),
  ]);
  res.json({ items: page.rows, total: count.rows[0].total });
});

employees.get('/:id', async (req, res) => {
  res.json(await findEmployee(idParam.parse(req.params).id));
});

/** The choices for the drop-downs in the UI. */
export const reference = Router();

reference.get('/', async (_req, res) => {
  const [countries, jobTitles] = await Promise.all([
    pool.query('SELECT code, name, currency FROM countries ORDER BY name'),
    pool.query('SELECT DISTINCT job_title AS title FROM employees WHERE deleted_at IS NULL ORDER BY 1'),
  ]);
  res.json({
    countries: countries.rows,
    jobTitles: jobTitles.rows.map((row) => row.title),
    departments: DEPARTMENTS,
  });
});

async function findEmployee(id: number) {
  const { rows } = await pool.query(`${SELECT} WHERE e.id = $1 AND e.deleted_at IS NULL`, [id]);
  if (!rows[0]) throw new AppError(404, 'Employee not found');
  return rows[0];
}
