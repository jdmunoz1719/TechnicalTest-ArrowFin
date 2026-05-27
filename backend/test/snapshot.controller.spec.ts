import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ForbiddenException } from '@nestjs/common';
import request from 'supertest';
import { SnapshotController } from '../src/snapshot/presentation/snapshot.controller';
import { SnapshotService } from '../src/snapshot/application/snapshot.service';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { AuthenticatedTrader } from '../src/common/decorators/current-trader.decorator';
import { TraderSnapshot } from '../src/snapshot/core/domain/snapshot.entity';

describe('SnapshotController', () => {
  let app: INestApplication;
  let snapshotService: jest.Mocked<SnapshotService>;

  const mockTrader: AuthenticatedTrader = {
    traderId: 'T-001',
    accountId: 'ACC-1001',
    brokerId: 'BRK-ARWP',
  };

  const mockSnapshot = new TraderSnapshot({
    traderId: 'T-001',
    brokerId: 'BRK-ARWP',
    accountId: 'ACC-1001',
    tradeDate: '2026-05-26',
    accountBalance: 52480,
    positions: [],
    pnl: {
      realized: 0,
      unrealized: 0,
      totalCommissions: 0,
      net: 0,
    },
  });

  beforeEach(async () => {
    const mockSnapshotService = {
      getDailySnapshot: jest.fn().mockResolvedValue(mockSnapshot),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [SnapshotController],
      providers: [
        {
          provide: SnapshotService,
          useValue: mockSnapshotService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          const request = context.switchToHttp().getRequest();
          request.user = mockTrader;
          return true;
        },
      })
      .compile();

    snapshotService = moduleFixture.get(SnapshotService) as jest.Mocked<
      SnapshotService
    >;
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /snapshot/:accountId', () => {
    it('should return snapshot for authenticated trader', async () => {
      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      expect(response.body).toHaveProperty('traderId', 'T-001');
      expect(response.body).toHaveProperty('accountId', 'ACC-1001');
      expect(response.body).toHaveProperty('accountBalance', 52480);
      expect(response.body).toHaveProperty('positions');
      expect(response.body).toHaveProperty('pnl');
      expect(response.body).toHaveProperty('riskScore');
      // brokerId should NOT be in response
      expect(response.body).not.toHaveProperty('brokerId');
    });

    it('should call service with correct parameters', async () => {
      await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      expect(snapshotService.getDailySnapshot).toHaveBeenCalledWith(
        expect.objectContaining({
          traderId: 'T-001',
          brokerId: 'BRK-ARWP',
          accountId: 'ACC-1001',
        }),
      );
    });

    it('should return 403 if account ID in path does not match JWT account', async () => {
      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-9999')
        .expect(403);

      expect(response.body.message).toContain('Account not accessible');
      // Service should NOT be called if path account doesn't match JWT
      expect(snapshotService.getDailySnapshot).not.toHaveBeenCalled();
    });

    it('should accept optional date query parameter', async () => {
      await request(app.getHttpServer())
        .get('/snapshot/ACC-1001?date=2026-05-25')
        .expect(200);

      expect(snapshotService.getDailySnapshot).toHaveBeenCalledWith(
        expect.objectContaining({
          tradeDate: new Date('2026-05-25'),
        }),
      );
    });

    it('should accept valid ISO8601 dates', async () => {
      // Today or earlier dates should be accepted
      const today = new Date().toISOString().split('T')[0];

      await request(app.getHttpServer())
        .get(`/snapshot/ACC-1001?date=${today}`)
        .expect(200);

      expect(snapshotService.getDailySnapshot).toHaveBeenCalled();
    });

    it('should use today date when date param is omitted', async () => {
      await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      // Service should be called with a date close to today
      const call = snapshotService.getDailySnapshot.mock.calls[0][0];
      const today = new Date();
      expect(call.tradeDate.toDateString()).toBe(today.toDateString());
    });

    it('should exclude PII fields from response (no name, email, phone, SSN)', async () => {
      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      const sensitiveFields = [
        'firstName',
        'lastName',
        'email',
        'phone',
        'ssnLast4',
        'addressLine1',
        'city',
        'state',
        'postalCode',
      ];

      for (const field of sensitiveFields) {
        expect(response.body).not.toHaveProperty(field);
      }
    });
  });

  describe('Tenant Isolation', () => {
    it('should return 403 if service throws ForbiddenException', async () => {
      snapshotService.getDailySnapshot.mockRejectedValueOnce(
        new ForbiddenException('Account not accessible'),
      );

      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(403);

      expect(response.body.message).toContain('Account not accessible');
    });

    it('should pass brokerId from JWT to service', async () => {
      await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      const call = snapshotService.getDailySnapshot.mock.calls[0][0];
      expect(call.brokerId).toBe('BRK-ARWP');
    });

    it('should never log brokerId in error responses', async () => {
      snapshotService.getDailySnapshot.mockRejectedValueOnce(
        new Error('Database connection failed'),
      );

      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(500);

      // Response should be generic for 5xx
      expect(response.body.message).toBe('Internal server error');
      // No database details, no internal stack trace
      expect(response.body.message).not.toContain('connection');
    });
  });

  describe('Response DTO', () => {
    it('should return positions with only allowed fields', async () => {
      const snapshotWithPositions = new TraderSnapshot({
        traderId: 'T-001',
        brokerId: 'BRK-ARWP',
        accountId: 'ACC-1001',
        tradeDate: '2026-05-26',
        accountBalance: 52480,
        positions: [
          {
            instrumentSymbol: 'ES',
            description: 'E-mini S&P 500',
            netQty: 2,
            avgPrice: 5840.5,
            currentMarketPrice: 5842.5,
            unrealizedPnl: 100,
            notional: 584250,
          },
        ],
        pnl: {
          realized: 500,
          unrealized: 100,
          totalCommissions: 5,
          net: 595,
        },
      });

      snapshotService.getDailySnapshot.mockResolvedValueOnce(
        snapshotWithPositions,
      );

      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      expect(response.body.positions).toHaveLength(1);
      expect(response.body.positions[0]).toEqual({
        instrumentSymbol: 'ES',
        description: 'E-mini S&P 500',
        netQty: 2,
        avgPrice: 5840.5,
        currentMarketPrice: 5842.5,
        unrealizedPnl: 100,
        notional: 584250,
      });

      expect(response.body.pnl).toEqual({
        realized: 500,
        unrealized: 100,
        totalCommissions: 5,
        net: 595,
      });
    });

    it('should cap risk score at 100 in response', async () => {
      const response = await request(app.getHttpServer())
        .get('/snapshot/ACC-1001')
        .expect(200);

      expect(response.body.riskScore).toBeGreaterThanOrEqual(0);
      expect(response.body.riskScore).toBeLessThanOrEqual(100);
    });
  });
});
