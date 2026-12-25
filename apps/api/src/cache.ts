/** The part of Redis that the cache needs. The tests use a simple Map instead. */
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', seconds: number): Promise<unknown>;
  incr(key: string): Promise<number>;
}

/**
 * Remembers results until the data changes. Every key contains a version number, and clear() raises that
 * number. Old results are then never read again, and Redis removes them when their time is up.
 */
export function createCache(store: Store, name: string, seconds = 300) {
  const running = new Map<string, Promise<unknown>>();

  return {
    async get<T>(key: string, compute: () => Promise<T>): Promise<{ value: T; hit: boolean }> {
      let fullKey: string;
      try {
        // The version is read before computing. If the data changes meanwhile, the result is saved
        // under the old version, so a slow request can never bring old figures back.
        fullKey = `${name}:${(await store.get(`${name}:version`)) ?? 0}:${key}`;
        const saved = await store.get(fullKey);
        if (saved !== null) return { value: JSON.parse(saved), hit: true };
      } catch {
        return { value: await compute(), hit: false }; // without Redis we are slower, but still correct
      }

      // If many people ask at the same moment, compute only once.
      let result = running.get(fullKey) as Promise<T> | undefined;
      if (!result) {
        result = compute()
          .then(async (value) => {
            await store.set(fullKey, JSON.stringify(value), 'EX', seconds).catch(() => {});
            return value;
          })
          .finally(() => running.delete(fullKey));
        running.set(fullKey, result);
      }
      return { value: await result, hit: false };
    },

    /** Call this after every change to the data. If it fails, old results still expire by themselves. */
    async clear(): Promise<void> {
      await store.incr(`${name}:version`).catch(() => {});
    },
  };
}
