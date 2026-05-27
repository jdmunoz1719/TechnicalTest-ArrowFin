import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthRepository } from '../core/ports/auth.repository.port';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Dev-only login: accepts traderId + accountId, returns a signed JWT.
   * In production this would verify credentials against an identity provider.
   */
  async login(traderId: string, accountId: string): Promise<string> {
    const account = await this.authRepository.findAccountByTraderAndAccountIfIsActive(
      traderId,
      accountId,
    );

    if (!account) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = {
      sub: traderId,
      bid: account.trader.brokerId,
      aid: accountId,
    };

    return this.jwt.sign(payload);
  }
}
