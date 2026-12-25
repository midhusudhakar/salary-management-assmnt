import { Worker } from 'bullmq';
import { pool } from './db.js';
import { giveUp, queueForgotten, runImport } from './imports.js';
import { closeQueue, connection, IMPORTS } from './queue.js';
import { redis } from './redis.js';

// One process handles two files at a time. For more, start more workers.
const worker = new Worker<{ id: string }>(IMPORTS, (job) => runImport(job.data.id), { connection, concurrency: 2 });

worker.on('error', () => {}); // redis.ts already reports an outage
worker.on('completed', (job) => console.log(`Finished ${job.id}`));
worker.on('failed', (job, error) => {
  console.error(`Attempt ${job?.attemptsMade} of ${job?.id} failed:`, error.message);
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) giveUp(job.data.id).catch(console.error);
});

// An ordinary timer, because this must also work after Redis has lost its data.
const timer = setInterval(() => queueForgotten().catch(console.error), 30_000);

pool.on('error', (error) => console.error('Database connection lost:', error.message));
console.log('Worker is ready');

// On shutdown, finish the running import first.
process.on('SIGTERM', async () => {
  clearInterval(timer);
  await worker.close();
  await closeQueue();
  redis.disconnect();
  await pool.end();
});
