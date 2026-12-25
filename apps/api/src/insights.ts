import { Router, type Response } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { createCache } from './cache.js';
import { pool } from './db.js';
import { AppError } from './errors.js';
import { redis } from './redis.js';

type Db = Pick<pg.Pool, 'query'>;

const STATS = `
  count(*) AS headcount, min(e.salary) AS min, max(e.salary) AS max, round(avg(e.salary), 2) AS average,
  round(percentile_cont(0.5) WITHIN GROUP (ORDER BY e.salary)::numeric, 2) AS median`;

/** Minimum, maximum, average and median salary for every country, in its own currency. */
export async function countryStats(db: Db) {
  const { rows } = await db.query(
    `SELECT c.code, c.name, c.currency, ${STATS}, round(sum(e.salary) * c.usd_rate, 2) AS "payrollUsd"
     FROM employees e JOIN countries c ON c.code = e.country_code
     WHERE e.deleted_at IS NULL
     GROUP BY c.code ORDER BY headcount DESC, c.name`,
  );
  return rows;
}

/** The same figures for each job title in one country, best paid first. */
export async function jobTitleStats(db: Db, countryCode: string) {
  const { rows } = await db.query(
    `SELECT e.job_title AS "jobTitle", ${STATS}
     FROM employees e
     WHERE e.country_code = $1 AND e.deleted_at IS NULL
     GROUP BY e.job_title ORDER BY average DESC`,
    [countryCode],
  );
  return rows;
}

/** People whose salary is furthest from the median for the same job title in the same country. */
export async function payGaps(db: Db, limit = 10) {
  const { rows } = await db.query(
    `WITH peers AS (
       SELECT country_code, job_title,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY salary)::numeric AS median
       FROM employees WHERE deleted_at IS NULL
       GROUP BY country_code, job_title
       HAVING count(*) >= 5 -- in smaller groups a median means little and could reveal one person's pay
     )
     SELECT e.id, e.full_name AS "fullName", e.job_title AS "jobTitle", c.name AS "countryName", c.currency,
            e.salary, round(p.median, 2) AS "peerMedian", round((e.salary / p.median - 1) * 100, 1) AS "gapPercent"
     FROM employees e
     JOIN peers p USING (country_code, job_title)
     JOIN countries c ON c.code = e.country_code
     WHERE e.deleted_at IS NULL
     ORDER BY abs(e.salary / p.median - 1) DESC, e.id
     LIMIT $1`,
    [limit],
  );
  return rows;
}

/** Insights read every salary, so we keep the results until an employee changes. */
export const insightsCache = createCache(redis, 'insights');

/** Answers from the cache if possible. The X-Cache header shows whether it was. */
async function send(res: Response, key: string, compute: () => Promise<unknown>) {
  const { value, hit } = await insightsCache.get(key, compute);
  res.set('X-Cache', hit ? 'hit' : 'miss').json({ items: value });
}

export const insights = Router();

insights.get('/countries', async (_req, res) => {
  await send(res, 'countries', () => countryStats(pool));
});

insights.get('/countries/:code/job-titles', async (req, res) => {
  const { code } = z.object({ code: z.string().length(2).toUpperCase() }).parse(req.params);
  await send(res, `job-titles:${code}`, async () => {
    const items = await jobTitleStats(pool, code);
    if (items.length === 0) throw new AppError(404, 'Nobody is employed in this country');
    return items;
  });
});

insights.get('/pay-gaps', async (_req, res) => {
  await send(res, 'pay-gaps', () => payGaps(pool));
});
