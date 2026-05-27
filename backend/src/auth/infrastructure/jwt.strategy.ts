import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthRepository } from '../core/ports/auth.repository.port';

export interface JwtPayload {
  sub: string; // traderId
  bid: string; // brokerId (tenant key)
  aid: string; // accountId
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authRepository: AuthRepository) {
    super({
      // Only accept Bearer tokens from Authorization header
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
      // Explicitly lock the algorithm — prevents "none" algorithm attack
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload) {
    // Re-validate that the trader and account still belong to the claimed broker.
    // This catches revoked sessions even if the token hasn't expired.
    const account = await this.authRepository.findAccountForTokenValidationIfIsActive(
      payload.aid,
      payload.sub,
      payload.bid,
    );

    if (!account) {
      // Logged at warn level — no PII in message
      throw new UnauthorizedException('Token no longer valid');
    }

    // This object becomes req.user in every protected route
    return {
      traderId: payload.sub,
      brokerId: payload.bid,
      accountId: payload.aid,
    };
  }
}
