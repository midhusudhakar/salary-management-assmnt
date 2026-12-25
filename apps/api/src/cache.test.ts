import { beforeEach, expect, it, vi } from 'vitest';
import { createCache, type Store } from './cache.js';

function memoryStore(): Store {
  const data = new Map<string, string>();
  return {
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => data.set(key, value),
    incr: async (key) => {
      const next = Number(data.get(key) ?? 0) + 1;
      data.set(key, String(next));
      return next;
    },
  };
}

let store: Store;
beforeEach(() => {
  store = memoryStore();
});

it('computes once, then uses the saved result', async () => {
  const cache = createCache(store, 'test');
  const compute = vi.fn(async () => ({ average: 10 }));
  expect(await cache.get('a', compute)).toEqual({ value: { average: 10 }, hit: false });
  expect(await cache.get('a', compute)).toEqual({ value: { average: 10 }, hit: true });
  expect(compute).toHaveBeenCalledTimes(1);
});

it('computes again after clear, also when another container cleared it', async () => {
  const one = createCache(store, 'test');
  const other = createCache(store, 'test');
  await one.get('a', async () => 1);
  await other.clear();
  expect((await one.get('a', async () => 2)).value).toBe(2);
});

it('computes once when many ask at the same moment', async () => {
  const cache = createCache(store, 'test');
  const compute = vi.fn(async () => 1);
  await Promise.all(Array.from({ length: 20 }, () => cache.get('a', compute)));
  expect(compute).toHaveBeenCalledTimes(1);
});

it('never lets a slow request bring old figures back', async () => {
  const cache = createCache(store, 'test');
  let finish!: (value: string) => void;
  const slow = cache.get('a', () => new Promise<string>((resolve) => (finish = resolve)));
  await vi.waitFor(() => expect(finish).toBeDefined());

  await cache.clear(); // the data changes while the slow request is still computing
  finish('old');
  await slow;
  expect((await cache.get('a', async () => 'new')).value).toBe('new');
});

it('still answers when Redis is down', async () => {
  const fail = async () => Promise.reject(new Error('down'));
  const cache = createCache({ get: fail, set: fail, incr: fail }, 'test');
  expect(await cache.get('a', async () => 1)).toEqual({ value: 1, hit: false });
  await expect(cache.clear()).resolves.toBeUndefined();
});
