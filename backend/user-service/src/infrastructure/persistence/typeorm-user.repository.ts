import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewUser, UserProfileUpdate, UserRepositoryPort } from '../../domain/ports/user-repository.port';
import { User } from '../../domain/user';
import { UserOrmEntity } from './user.orm-entity';

function toDomain(row: UserOrmEntity): User {
  return new User(
    row.id,
    row.email,
    row.username,
    row.passwordHash,
    row.createdAt,
    row.updatedAt,
    row.displayName,
    row.firstName,
    row.lastName,
    row.gender,
    row.age,
    row.weight,
    row.height,
    row.favoriteExercise,
    row.country,
    row.gym,
  );
}

@Injectable()
export class TypeOrmUserRepository implements UserRepositoryPort {
  constructor(@InjectRepository(UserOrmEntity) private readonly repo: Repository<UserOrmEntity>) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.repo.findOneBy({ id });
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.repo.findOneBy({ email });
    return row ? toDomain(row) : null;
  }

  async findByEmailOrUsername(email: string, username: string): Promise<User | null> {
    const row = await this.repo.findOne({ where: [{ email }, { username }] });
    return row ? toDomain(row) : null;
  }

  async create(user: NewUser): Promise<User> {
    const row = this.repo.create(user);
    const saved = await this.repo.save(row);
    return toDomain(saved);
  }

  async update(id: string, changes: UserProfileUpdate): Promise<User | null> {
    const row = await this.repo.findOneBy({ id });
    if (!row) return null;
    Object.assign(row, changes);
    const saved = await this.repo.save(row);
    return toDomain(saved);
  }
}
