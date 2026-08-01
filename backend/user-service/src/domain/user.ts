/**
 * Domain entity — plain data, no ORM/framework decorators.
 * Infrastructure adapters map to/from this shape; nothing in
 * domain/ or application/ ever imports TypeORM.
 */
export class User {
  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly username: string,
    public readonly passwordHash: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
    public readonly displayName?: string,
    public readonly firstName?: string,
    public readonly lastName?: string,
    public readonly gender?: string,
    public readonly age?: number,
    public readonly weight?: number,
    public readonly height?: number,
    public readonly favoriteExercise?: string,
    public readonly country?: string,
    public readonly gym?: string,
  ) {}
}

export type SanitizedUser = Omit<User, 'passwordHash'>;

export function sanitizeUser(user: User): SanitizedUser {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}
