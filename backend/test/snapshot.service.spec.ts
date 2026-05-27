import { ForbiddenException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';
import { SnapshotService } from '../src/snapshot/application/snapshot.service';
import { FillRecord } from '../src/snapshot/domain/snapshot.entity';
import { SnapshotRepository } from '../src/snapshot/domain/snapshot.repository.port';

// ─── Mock Repository ──────────────────────────────────────────────────────────

const makeRepo = (
  overrides?: Partial<SnapshotRepository>,
): SnapshotRepository =>
  ({
    findAccountWithTenantCheck: jest.fn().mockResolvedValue({
      id: 'ACC-1001',
      balance: new Decimal('52480.25'),
      status: 'active',
    }),
    findDayFills: jest.fn().mockResolvedValue([]),
    ...overrides,
  }) as unknown as SnapshotRepository;

// ─── Fill factory ─────────────────────────────────────────────────────────────

const fill = (overrides: Partial<FillRecord> = {}): FillRecord => ({
  id: 'F-TEST-1',
  instrumentSymbol: 'ES',
  instrumentDescription: 'E-mini S&P 500',
  pointValueUsd: 50,
  side: 'BUY',
  quantity: 1,
  price: 5820.0,
  commissionUsd: 1.25,
  ...overrides,
});

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SnapshotService', () => {
  let service: SnapshotService;

  beforeEach(() => {
    service = new SnapshotService(makeRepo());
  });

  // ── Tenant isolation ────────────────────────────────────────────────────────

  describe('tenant isolation', () => {
    it('throws ForbiddenException when account does not belong to the trader+broker', async () => {
      const repo = makeRepo({
        findAccountWithTenantCheck: jest.fn().mockResolvedValue(null),
      });
      service = new SnapshotService(repo);

      await expect(
        service.getDailySnapshot({
          traderId: 'T-001',
          brokerId: 'BRK-PROP1', // wrong broker for T-001
          accountId: 'ACC-1001',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('calls findAccountWithTenantCheck with the exact brokerId from JWT', async () => {
      const repo = makeRepo();
      service = new SnapshotService(repo);

      await service.getDailySnapshot({
        traderId: 'T-001',
        brokerId: 'BRK-ARWP',
        accountId: 'ACC-1001',
      });

      expect(repo.findAccountWithTenantCheck).toHaveBeenCalledWith(
        'ACC-1001',
        'T-001',
        'BRK-ARWP',
      );
    });
  });

  // ── computeFromFills — pure unit tests, no I/O ──────────────────────────────

  describe('computeFromFills', () => {
    it('returns empty positions and zero P&L when no fills', () => {
      const result = service.computeFromFills([]);
      expect(result.positions).toHaveLength(0);
      expect(result.pnl.realized).toBe(0);
      expect(result.pnl.unrealized).toBe(0);
      expect(result.pnl.net).toBe(0);
    });

    it('computes a net long position when buys > sells', () => {
      const fills: FillRecord[] = [
        fill({ side: 'BUY', quantity: 2, price: 5820.0 }),
        fill({ side: 'SELL', quantity: 1, price: 5825.0 }),
      ];
      const { positions, pnl } = service.computeFromFills(fills);

      expect(positions).toHaveLength(1);
      expect(positions[0].netQty).toBe(1); // 2 bought - 1 sold = 1 long

      // Realized P&L: sold 1 @ 5825 vs bought @ 5820 = 5 pts * 50 = $250
      expect(pnl.realized).toBe(250);
    });

    it('returns no open position when buys and sells fully net out', () => {
      const fills: FillRecord[] = [
        fill({ side: 'BUY', quantity: 2, price: 5820.0 }),
        fill({ side: 'SELL', quantity: 2, price: 5830.0 }),
      ];
      const { positions } = service.computeFromFills(fills);
      expect(positions).toHaveLength(0);
    });

    it('computes realized P&L correctly for a round-trip trade', () => {
      // BUY 2 @ 5820, SELL 2 @ 5830 => realized = 2 * 10pts * $50 = $1,000
      const fills: FillRecord[] = [
        fill({ id: 'F-1', side: 'BUY', quantity: 2, price: 5820.0 }),
        fill({ id: 'F-2', side: 'SELL', quantity: 2, price: 5830.0 }),
      ];
      const { pnl } = service.computeFromFills(fills);
      expect(pnl.realized).toBe(1000);
    });

    it('accumulates commissions across all fills', () => {
      const fills: FillRecord[] = [
        fill({ id: 'F-1', commissionUsd: 1.25 }),
        fill({ id: 'F-2', commissionUsd: 2.5 }),
        fill({ id: 'F-3', commissionUsd: 1.25 }),
      ];
      const { pnl } = service.computeFromFills(fills);
      expect(pnl.totalCommissions).toBe(5.0);
    });

    it('handles multiple instruments independently', () => {
      const fills: FillRecord[] = [
        fill({
          instrumentSymbol: 'ES',
          pointValueUsd: 50,
          side: 'BUY',
          quantity: 1,
          price: 5820,
        }),
        fill({
          instrumentSymbol: 'NQ',
          pointValueUsd: 20,
          side: 'BUY',
          quantity: 1,
          price: 20800,
          instrumentDescription: 'E-mini Nasdaq-100',
        }),
      ];
      const { positions } = service.computeFromFills(fills);
      expect(positions).toHaveLength(2);
      const symbols = positions.map((p) => p.instrumentSymbol);
      expect(symbols).toContain('ES');
      expect(symbols).toContain('NQ');
    });

    it('computes a net short position when sells > buys', () => {
      const fills: FillRecord[] = [
        fill({ side: 'SELL', quantity: 3, price: 5825.0 }),
        fill({ side: 'BUY', quantity: 1, price: 5820.0 }),
      ];
      const { positions, pnl } = service.computeFromFills(fills);
      expect(positions[0].netQty).toBe(-2); // net short 2 contracts
      // Realized: 1 short closed at 5820 vs sold at 5825 = 5 pts * 50 = $250 profit
      expect(pnl.realized).toBe(250);
    });
  });

  // ── Risk score ───────────────────────────────────────────────────────────────

  describe('risk score', () => {
    it('is 0 when there are no open positions', async () => {
      const snapshot = await service.getDailySnapshot({
        traderId: 'T-001',
        brokerId: 'BRK-ARWP',
        accountId: 'ACC-1001',
      });
      expect(snapshot.riskScore).toBe(0);
    });

    it('caps at 100 even if notional exceeds balance', async () => {
      // Open position with massive notional relative to balance
      const repo = makeRepo({
        findDayFills: jest.fn().mockResolvedValue([
          fill({ side: 'BUY', quantity: 100, price: 5820.0 }), // notional >> balance
        ]),
      });
      service = new SnapshotService(repo);
      const snapshot = await service.getDailySnapshot({
        traderId: 'T-001',
        brokerId: 'BRK-ARWP',
        accountId: 'ACC-1001',
      });
      expect(snapshot.riskScore).toBe(100);
    });

    it('is between 0 and 100 for a normal position', async () => {
      const repo = makeRepo({
        findDayFills: jest
          .fn()
          .mockResolvedValue([
            fill({ side: 'BUY', quantity: 1, price: 5820.0 }),
          ]),
      });
      service = new SnapshotService(repo);
      const snapshot = await service.getDailySnapshot({
        traderId: 'T-001',
        brokerId: 'BRK-ARWP',
        accountId: 'ACC-1001',
      });
      expect(snapshot.riskScore).toBeGreaterThanOrEqual(0);
      expect(snapshot.riskScore).toBeLessThanOrEqual(100);
    });
  });
});
