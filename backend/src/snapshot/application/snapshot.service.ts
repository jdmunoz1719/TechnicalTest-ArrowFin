import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  DailyPnl,
  FillRecord,
  Position,
  TraderSnapshot,
} from '../core/domain/snapshot.entity';
import { SnapshotRepository } from '../core/ports/snapshot.repository.port';

// Mock market prices — in production these come from a market data feed
const MOCK_MARKET_PRICES: Record<string, number> = {
  ES: 5842.5,
  NQ: 20875.0,
  MES: 5842.5,
  CL: 78.45,
  GC: 3280.0,
};

@Injectable()
export class SnapshotService {
  constructor(private readonly repo: SnapshotRepository) {}

  async getDailySnapshot(params: {
    traderId: string;
    brokerId: string;
    accountId: string;
    tradeDate?: Date;
  }): Promise<TraderSnapshot> {
    const { traderId, brokerId, accountId } = params;
    const tradeDate = params.tradeDate ?? new Date();

    // Step 1: Verify the account belongs to this trader AND this broker.
    // This is the tenant isolation check — failing here returns 403, not 404,
    // to avoid leaking whether other accounts exist (IDOR prevention).
    const account = await this.repo.findAccountWithTenantCheck(
      accountId,
      traderId,
      brokerId,
    );
    if (!account) {
      throw new ForbiddenException('Account not accessible');
    }

    // Step 2: Fetch today's fills (repository enforces tenant scope internally)
    const fills = await this.repo.findDayFills({
      accountId,
      brokerId,
      tradeDate,
    });

    // Step 3: Compute positions and P&L from fills
    const { positions, pnl } = this.computeFromFills(fills);

    return new TraderSnapshot({
      traderId,
      brokerId,
      accountId,
      tradeDate: tradeDate.toISOString().split('T')[0],
      accountBalance: account.balance,
      positions,
      pnl,
    });
  }

  /**
   * Pure function: given a list of fills, derives open positions and day P&L.
   * FIFO matching for realized P&L.
   * Exported for unit testing without any I/O dependencies.
   */
  computeFromFills(fills: FillRecord[]): {
    positions: Position[];
    pnl: DailyPnl;
  } {
    // Group fills by instrument
    const byInstrument = new Map<string, FillRecord[]>();
    for (const fill of fills) {
      const existing = byInstrument.get(fill.instrumentSymbol) ?? [];
      byInstrument.set(fill.instrumentSymbol, [...existing, fill]);
    }

    let totalRealized = 0;
    let totalUnrealized = 0;
    let totalCommissions = 0;
    const positions: Position[] = [];

    for (const [symbol, instFills] of byInstrument.entries()) {
      const result = this.computeInstrumentPosition(instFills);
      totalRealized += result.realizedPnl;
      totalCommissions += result.totalCommissions;

      if (result.netQty !== 0) {
        const currentPrice = MOCK_MARKET_PRICES[symbol] ?? result.avgPrice;
        const pointValue = instFills[0].pointValueUsd;
        const direction = result.netQty > 0 ? 1 : -1;
        const unrealizedPnl =
          (currentPrice - result.avgPrice) *
          Math.abs(result.netQty) *
          pointValue *
          direction;
        const notional = Math.abs(result.netQty) * currentPrice * pointValue;

        totalUnrealized += unrealizedPnl;
        positions.push({
          instrumentSymbol: symbol,
          description: instFills[0].instrumentDescription,
          netQty: result.netQty,
          avgPrice: result.avgPrice,
          currentMarketPrice: currentPrice,
          unrealizedPnl: Math.round(unrealizedPnl * 100) / 100,
          notional: Math.round(notional * 100) / 100,
        });
      }
    }

    const pnl: DailyPnl = {
      realized: Math.round(totalRealized * 100) / 100,
      unrealized: Math.round(totalUnrealized * 100) / 100,
      totalCommissions: Math.round(totalCommissions * 100) / 100,
      net:
        Math.round((totalRealized + totalUnrealized - totalCommissions) * 100) /
        100,
    };

    return { positions, pnl };
  }

  /**
   * FIFO P&L matching for a single instrument.
   * Returns: net open quantity, avg price of open position, total realized P&L.
   */
  private computeInstrumentPosition(fills: FillRecord[]): {
    netQty: number;
    avgPrice: number;
    realizedPnl: number;
    totalCommissions: number;
  } {
    // Long queue (FIFO): [{ qty, price }]
    const longQueue: Array<{ qty: number; price: number }> = [];
    const shortQueue: Array<{ qty: number; price: number }> = [];
    let realizedPnl = 0;
    let totalCommissions = 0;

    for (const fill of fills) {
      totalCommissions += fill.commissionUsd;
      const pointValue = fill.pointValueUsd;

      if (fill.side === 'BUY') {
        let remainingQty = fill.quantity;
        // Close short positions first (FIFO)
        while (remainingQty > 0 && shortQueue.length > 0) {
          const short = shortQueue[0];
          const matched = Math.min(remainingQty, short.qty);
          realizedPnl += (short.price - fill.price) * matched * pointValue;
          short.qty -= matched;
          remainingQty -= matched;
          if (short.qty === 0) shortQueue.shift();
        }
        if (remainingQty > 0) {
          longQueue.push({ qty: remainingQty, price: fill.price });
        }
      } else {
        let remainingQty = fill.quantity;
        // Close long positions first (FIFO)
        while (remainingQty > 0 && longQueue.length > 0) {
          const long = longQueue[0];
          const matched = Math.min(remainingQty, long.qty);
          realizedPnl += (fill.price - long.price) * matched * pointValue;
          long.qty -= matched;
          remainingQty -= matched;
          if (long.qty === 0) longQueue.shift();
        }
        if (remainingQty > 0) {
          shortQueue.push({ qty: remainingQty, price: fill.price });
        }
      }
    }

    const openLongQty = longQueue.reduce((s, x) => s + x.qty, 0);
    const openShortQty = shortQueue.reduce((s, x) => s + x.qty, 0);
    const netQty = openLongQty - openShortQty;

    let avgPrice = 0;
    if (netQty > 0 && longQueue.length > 0) {
      avgPrice =
        longQueue.reduce((s, x) => s + x.price * x.qty, 0) / openLongQty;
    } else if (netQty < 0 && shortQueue.length > 0) {
      avgPrice =
        shortQueue.reduce((s, x) => s + x.price * x.qty, 0) / openShortQty;
    }

    return {
      netQty,
      avgPrice: Math.round(avgPrice * 100) / 100,
      realizedPnl: Math.round(realizedPnl * 100) / 100,
      totalCommissions: Math.round(totalCommissions * 100) / 100,
    };
  }
}
