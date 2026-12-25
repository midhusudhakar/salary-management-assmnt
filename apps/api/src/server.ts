import { app } from './app.js';
import { pool } from './db.js';
import { closeQueue } from './queue.js';
import { redis } from './redis.js';

const port = Number(process.env.PORT ?? 4000);
const server = app.listen(port, () => console.log(`API on http://localhost:${port}`));

// A lost idle connection must not crash the API; the pool opens a new one.
pool.on('error', (error) => console.error('Database connection lost:', error.message));

// On shutdown, finish running requests before closing the connections.
process.on('SIGTERM', () => {
  server.close(() => {
    void pool.end();
    void closeQueue();
    redis.disconnect();
  });
});
