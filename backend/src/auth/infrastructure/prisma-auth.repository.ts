import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { AuthRepository } from '../core/ports/auth.repository.port';

@Injectable()
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAccountByTraderAndAccountIfIsActive(
    traderId: string,
    accountId: string,
  ) {
    return this.prisma.account.findFirst({
      where: {
        status: 'active',
        id: accountId,
        traderId,
      },
      include: {
        trader: { select: { brokerId: true } },
      },
    });
  }

  async findAccountForTokenValidationIfIsActive(
    accountId: string,
    traderId: string,
    brokerId: string,
  ) {
    return this.prisma.account.findFirst({
      where: {
        status: 'active',
        id: accountId,
        traderId,
        trader: { brokerId },
      },
      select: {
        id: true,
        traderId: true,
        trader: { select: { brokerId: true } },
      },
    });
  }
}
