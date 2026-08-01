import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PASSWORD_HASHER, PasswordHasherPort } from '../domain/ports/password-hasher.port';
import { TOKEN_ISSUER, TokenIssuerPort } from '../domain/ports/token-issuer.port';
import { USER_REPOSITORY, UserRepositoryPort } from '../domain/ports/user-repository.port';
import { sanitizeUser } from '../domain/user';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class LoginUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepositoryPort,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasherPort,
    @Inject(TOKEN_ISSUER) private readonly tokens: TokenIssuerPort,
  ) {}

  async execute(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await this.hasher.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const accessToken = this.tokens.sign({ sub: user.id, email: user.email, username: user.username });
    return { user: sanitizeUser(user), accessToken };
  }
}
