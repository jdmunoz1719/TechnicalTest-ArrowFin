import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { FillRecord } from '../core/domain/snapshot.entity';
import {
  AccountSummary,
  DayFillsQuery,
  SnapshotRepository,
} from '../core/ports/snapshot.repository.port';

@Injectable()
export class PrismaSnapshotRepository implements SnapshotRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Finds an account and verifies it belongs to both the traderId and brokerId.
   * A single compound query — avoids the time-of-check/time-of-use race condition
   * that would occur if we fetched the account first and verified tenant second.
   */
  async findAccountWithTenantCheck(
    accountId: string,
    traderId: string,
    brokerId: string,
  ): Promise<AccountSummary | null> {
    return this.prisma.account.findFirst({
      where: {
        id: accountId,
        traderId, // must match JWT sub
        trader: { brokerId }, // must match JWT bid (tenant key)
      },
      select: {
        id: true,
        balance: true,
        status: true,
        // Deliberately excluded: accountNumber (PII), buyingPower, maxPositionSize
      },
    });
  }

  /**
   * Fetches all fills for a given account on a given trading day.
   * The brokerId check is redundant given the account ownership check above,
   * but included as a defense-in-depth measure.
   *
   * Uses the @@index([accountId, filledAt]) index defined in schema.prisma —
   * without this index, a full table scan of fills would occur for every request.
   */
  async findDayFills(query: DayFillsQuery): Promise<FillRecord[]> {
    const dayStart = new Date(query.tradeDate);
    dayStart.setUTCHours(0, 0, 0, 0);

    const dayEnd = new Date(query.tradeDate);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const fills = await this.prisma.fill.findMany({
      where: {
        accountId: query.accountId,
        filledAt: { gte: dayStart, lte: dayEnd },
        // Defense-in-depth: also verify the account's trader belongs to this broker
        account: {
          trader: { brokerId: query.brokerId },
        },
      },
      include: {
        instrument: {
          select: {
            description: true,
            pointValueUsd: true,
          },
        },
      },
      orderBy: { filledAt: 'asc' }, // chronological order for correct FIFO matching
    });

    return fills.map((f) => ({
      id: f.id,
      instrumentSymbol: f.instrumentSymbol,
      instrumentDescription: f.instrument.description,
      pointValueUsd: Number(f.instrument.pointValueUsd),
      side: f.side as 'BUY' | 'SELL',
      quantity: f.quantity,
      price: Number(f.price),
      commissionUsd: Number(f.commissionUsd),
    }));
  }
}
