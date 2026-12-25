import { Redis } from 'ioredis';

// Without REDIS_URL, use the Redis inside our own container.
export const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';

// Fail at once when Redis is away, so a request never waits for it.
export const redis = new Redis(redisUrl, {
  enableOfflineQueue: false,
  maxRetriesPerRequest: 1,
  commandTimeout: 1_000,
  retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
});

// Report an outage once, not on every attempt to reconnect.
let down = false;
redis.on('error', (error) => {
  if (!down) console.error('Redis unavailable:', error.message);
  down = true;
});
redis.on('ready', () => {
  if (down) console.log('Redis is available again');
  down = false;
});
