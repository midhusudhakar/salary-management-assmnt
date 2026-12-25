import { Queue } from 'bullmq';
import { redisUrl } from './redis.js';

export const IMPORTS = 'imports';

// The queue waits and reconnects for as long as Redis is away, unlike the cache.
export const connection = { url: redisUrl, maxRetriesPerRequest: null };

const queue = new Queue<{ id: string }>(IMPORTS, { connection });
queue.on('error', () => {}); // redis.ts already reports an outage

/** Hands an import to a worker. If Redis is away this does nothing, and the worker finds the import later. */
export async function queueImport(id: string): Promise<void> {
  const added = queue.add('import', { id }, {
    jobId: `import-${id}`, // adding the same import twice still gives one job
    attempts: 3,
    backoff: { type: 'exponential', delay: 1_000 },
    removeOnComplete: true,
    removeOnFail: true,
  });
  added.catch(() => {});
  await Promise.race([added, new Promise((resolve) => setTimeout(resolve, 2_000))]).catch(() => {});
}

export const closeQueue = () => queue.close();
