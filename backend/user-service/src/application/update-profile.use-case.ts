import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { USER_REPOSITORY, UserRepositoryPort } from '../domain/ports/user-repository.port';
import { CACHE_STORE, CacheStorePort } from '../domain/ports/cache.port';
import { sanitizeUser } from '../domain/user';
import { UpdateUserDto } from './dto/update-user.dto';
import { profileCacheKey } from './get-profile.use-case';

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(CACHE_STORE) private readonly cache: CacheStorePort,
  ) {}

  async execute(userId: string, dto: UpdateUserDto) {
    const updated = await this.users.update(userId, dto);
    if (!updated) throw new NotFoundException('User not found');

    // Invalidate rather than overwrite — keeps this use-case as the single
    // place that knows the profile shape changed, GetProfileUseCase repopulates lazily.
    await this.cache.del(profileCacheKey(userId));

    return sanitizeUser(updated);
  }
}
