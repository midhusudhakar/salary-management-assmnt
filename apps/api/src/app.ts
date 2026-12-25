import express from 'express';
import { pool } from './db.js';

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
