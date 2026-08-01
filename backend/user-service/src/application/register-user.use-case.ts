import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { PASSWORD_HASHER, PasswordHasherPort } from '../domain/ports/password-hasher.port';
import { TOKEN_ISSUER, TokenIssuerPort } from '../domain/ports/token-issuer.port';
import { USER_REPOSITORY, UserRepositoryPort } from '../domain/ports/user-repository.port';
import { sanitizeUser } from '../domain/user';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class RegisterUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    @Inject(TOKEN_ISSUER) private readonly tokens: TokenIssuerPort,
  ) {}

  async execute(dto: CreateUserDto) {
    const exists = await this.users.findByEmailOrUsername(dto.email, dto.username);
    if (exists) throw new ConflictException('Email or username already taken');

    const passwordHash = await this.hasher.hash(dto.password);
    const user = await this.users.create({
      email: dto.email,
      username: dto.username,
      passwordHash,
      displayName: dto.displayName,
    });

    const accessToken = this.tokens.sign({ sub: user.id, email: user.email, username: user.username });
    return { user: sanitizeUser(user), accessToken };
  }
}
