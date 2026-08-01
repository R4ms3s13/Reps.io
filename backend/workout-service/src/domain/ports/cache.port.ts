export const CACHE_STORE = Symbol('CACHE_STORE');

/**
 * Port for an ephemeral, invalidatable cache — NOT a system of record.
 * MongoDB (via the repository ports) remains the only source of truth;
 * this only ever speeds up reads and is safe to flush at any time.
 */
export interface CacheStorePort {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}
