import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CacheStorePort } from '../../domain/ports/cache.port';

// Redis is shared infrastructure across services (same pattern as the shared
// RabbitMQ broker) — this prefix is what keeps workout-service's keys from
// ever colliding with user-service's or leaderboard-service's.
const KEY_PREFIX = 'workout-service:';

@Injectable()
export class RedisCacheStore implements CacheStorePort, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheStore.name);
  private readonly client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis(config.get<string>('REDIS_URL', 'redis://localhost:6379'), {
      lazyConnect: false,
      retryStrategy: (times) => Math.min(times * 200, 5000),
    });
    this.client.on('error', (err) => this.logger.warn(`Redis error: ${err.message}`));
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.client.get(KEY_PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (err) {
      // Cache is an optimization, never a hard dependency — fail open.
      this.logger.warn(`Cache GET failed for ${key}: ${(err as Error).message}`);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(KEY_PREFIX + key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      this.logger.warn(`Cache SET failed for ${key}: ${(err as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(KEY_PREFIX + key);
    } catch (err) {
      this.logger.warn(`Cache DEL failed for ${key}: ${(err as Error).message}`);
    }
  }

  onModuleDestroy() {
    this.client.disconnect();
  }
}
