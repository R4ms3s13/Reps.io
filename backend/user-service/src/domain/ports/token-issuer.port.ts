export const TOKEN_ISSUER = Symbol('TOKEN_ISSUER');

export interface TokenPayload {
  sub: string;
  email: string;
  username: string;
}

export interface TokenIssuerPort {
  sign(payload: TokenPayload): string;
}
