import { User } from '../user';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface NewUser {
  email: string;
  username: string;
  passwordHash: string;
  displayName?: string;
}

export interface UserProfileUpdate {
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
  weight?: number;
  height?: number;
  favoriteExercise?: string;
  country?: string;
  gym?: string;
}

/**
 * Port (driven side) — the application layer depends on this interface,
 * never on TypeORM directly. Implemented by an infrastructure adapter.
 */
export interface UserRepositoryPort {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByEmailOrUsername(email: string, username: string): Promise<User | null>;
  create(user: NewUser): Promise<User>;
  update(id: string, changes: UserProfileUpdate): Promise<User | null>;
}
