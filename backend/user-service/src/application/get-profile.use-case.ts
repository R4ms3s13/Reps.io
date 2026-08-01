import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { USER_REPOSITORY, UserRepositoryPort } from '../domain/ports/user-repository.port';
import { CACHE_STORE, CacheStorePort } from '../domain/ports/cache.port';
import { sanitizeUser, SanitizedUser } from '../domain/user';

const PROFILE_CACHE_TTL_SECONDS = 300; // profile fields change rarely; 5 min is a safe staleness window

export function profileCacheKey(userId: string): string {
  return `profile:${userId}`;
}

@Injectable()
export class GetProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(CACHE_STORE) private readonly cache: CacheStorePort,
  ) {}

  async execute(userId: string): Promise<SanitizedUser> {
    const cached = await this.cache.get<SanitizedUser>(profileCacheKey(userId));
    if (cached) return cached;

    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const sanitized = sanitizeUser(user);
    await this.cache.set(profileCacheKey(userId), sanitized, PROFILE_CACHE_TTL_SECONDS);
    return sanitized;
  }
}
