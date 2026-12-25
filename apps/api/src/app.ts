import express from 'express';
import { pool } from './db.js';
import { employees, reference } from './employees.js';
import { AppError, errorHandler } from './errors.js';
import { imports } from './imports.js';
import { insights } from './insights.js';

export const app = express();
app.use(express.json());

// Is the process running?
app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok' });
});

// Can it serve requests? Kubernetes stops sending traffic while this fails.
app.get('/readyz', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'database unavailable' });
  }
});

app.use('/api/v1/employees', employees);
app.use('/api/v1/reference', reference);
app.use('/api/v1/insights', insights);
app.use('/api/v1/imports', imports);

app.use(() => {
  throw new AppError(404, 'Not found');
});
app.use(errorHandler);
