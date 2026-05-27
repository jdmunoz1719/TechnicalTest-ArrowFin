import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { io, Socket } from 'socket.io-client';
import { TradingGateway, FillEvent } from '../src/gateway/presentation/trading.gateway';
import { GatewayModule } from '../src/gateway/gateway.module';
import { AuthModule } from '../src/auth/auth.module';
import { PrismaModule } from '../src/shared/prisma/prisma.module';

const TEST_SECRET = 'test-secret-key-32-chars-minimum!!';
const WS_URL = 'http://localhost:3099';

/**
 * Crea un JWT firmado con los claims de un trader de prueba.
 * El gateway verifica este token al conectar.
 */
function buildToken(
  jwtService: JwtService,
  overrides: Partial<{ sub: string; bid: string; aid: string }> = {},
): string {
  return jwtService.sign(
    { sub: 'T-TEST', bid: 'BRK-TEST', aid: 'ACC-TEST', ...overrides },
    { algorithm: 'HS256', expiresIn: '1h' },
  );
}

/**
 * Espera que un socket emita un evento específico o lanza timeout.
 */
function waitForEvent<T = unknown>(
  socket: Socket,
  event: string,
  timeoutMs = 3000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout esperando '${event}'`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe('TradingGateway — integración WebSocket', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let gateway: TradingGateway;
  let client: Socket;

  beforeAll(async () => {
    process.env.JWT_SECRET = TEST_SECRET;

    const module = await Test.createTestingModule({
      imports: [
        PrismaModule,
        AuthModule,
        JwtModule.register({
          secret: TEST_SECRET,
          signOptions: { algorithm: 'HS256' },
        }),
        GatewayModule,
      ],
    }).compile();

    app = module.createNestApplication();
    await app.listen(3099);

    jwtService = module.get<JwtService>(JwtService);
    gateway = module.get<TradingGateway>(TradingGateway);
  });

  afterAll(async () => {
    client?.disconnect();
    await app.close();
  });

  afterEach(() => {
    client?.disconnect();
  });

  // ─── Conexión y autenticación ───────────────────────────────────────────────

  it('emite "connected" con accountId cuando el JWT es válido', async () => {
    const token = buildToken(jwtService, { aid: 'ACC-001' });
    client = io(`${WS_URL}/trading`, {
      auth: { token },
      transports: ['websocket'],
    });

    const payload = await waitForEvent<{ accountId: string }>(client, 'connected');
    expect(payload.accountId).toBe('ACC-001');
  });

  it('desconecta al cliente y emite "error" si no hay token', async () => {
    client = io(`${WS_URL}/trading`, {
      auth: {},
      transports: ['websocket'],
    });

    const error = await waitForEvent<{ message: string }>(client, 'error');
    expect(error.message).toBe('Authentication failed');
  });

  it('desconecta al cliente si el JWT está firmado con secret incorrecto', async () => {
    const badToken = new JwtService({})
      .sign({ sub: 'T-X', bid: 'B-X', aid: 'A-X' }, { secret: 'wrong-secret' });

    client = io(`${WS_URL}/trading`, {
      auth: { token: badToken },
      transports: ['websocket'],
    });

    const error = await waitForEvent<{ message: string }>(client, 'error');
    expect(error.message).toBe('Authentication failed');
  });

  // ─── Aislamiento por tenant ─────────────────────────────────────────────────

  it('NO entrega snapshot:update a cliente de otro account', async () => {
    const tokenA = buildToken(jwtService, { bid: 'BRK-1', aid: 'ACC-A' });
    const tokenB = buildToken(jwtService, { bid: 'BRK-1', aid: 'ACC-B' });

    const clientA = io(`${WS_URL}/trading`, { auth: { token: tokenA }, transports: ['websocket'] });
    const clientB = io(`${WS_URL}/trading`, { auth: { token: tokenB }, transports: ['websocket'] });

    // Esperar conexión de ambos
    await Promise.all([
      waitForEvent(clientA, 'connected'),
      waitForEvent(clientB, 'connected'),
    ]);

    // Publicar update solo para ACC-A
    const receivedByB = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 800); // no debería llegar
      clientB.once('snapshot:update', () => {
        clearTimeout(timer);
        resolve(true);
      });
    });

    gateway.publishFillUpdate(
      {
        traderId: 'T-TEST',
        brokerId: 'BRK-1',
        accountId: 'ACC-A',
        accountBalance: 10000,
        positions: [],
        pnl: { realized: 0, unrealized: 0, totalCommissions: 0, net: 0 },
        riskScore: 0,
        tradeDate: '2025-01-01',
        fills: [],
      },
      {
        fillId: 'F-001',
        accountId: 'ACC-A',
        brokerId: 'BRK-1',
        instrumentSymbol: 'ES',
        side: 'buy',
        quantity: 1,
        price: 5000,
      } as FillEvent,
    );

    expect(await receivedByB).toBe(false);

    clientA.disconnect();
    clientB.disconnect();
  });

  // ─── Publicación de eventos ─────────────────────────────────────────────────

  it('entrega snapshot:update al cliente correcto con datos completos', async () => {
    const token = buildToken(jwtService, { bid: 'BRK-2', aid: 'ACC-2' });
    client = io(`${WS_URL}/trading`, { auth: { token }, transports: ['websocket'] });
    await waitForEvent(client, 'connected');

    const fill: FillEvent = {
      fillId: 'F-999',
      accountId: 'ACC-2',
      brokerId: 'BRK-2',
      instrumentSymbol: 'AAPL',
      side: 'buy',
      quantity: 10,
      price: 190.5,
    };

    gateway.publishFillUpdate(
      {
        traderId: 'T-TEST',
        brokerId: 'BRK-2',
        accountId: 'ACC-2',
        accountBalance: 50000,
        positions: [
          {
            instrumentSymbol: 'AAPL',
            description: 'Apple Inc.',
            netQty: 10,
            avgPrice: 190.5,
            currentMarketPrice: 190.5,
            unrealizedPnl: 0,
            notional: 1905,
          },
        ],
        pnl: { realized: 0, unrealized: 0, totalCommissions: 1.5, net: -1.5 },
        riskScore: 4,
        tradeDate: '2025-01-01',
        fills: [],
      },
      fill,
    );

    const update = await waitForEvent<{
      fill: { id: string; instrumentSymbol: string; side: string; quantity: number; price: number };
      snapshot: { positions: unknown[]; pnl: unknown; riskScore: number; accountBalance: number };
    }>(client, 'snapshot:update');

    expect(update.fill.id).toBe('F-999');
    expect(update.fill.instrumentSymbol).toBe('AAPL');
    expect(update.fill.quantity).toBe(10);
    expect(update.snapshot.positions).toHaveLength(1);
    expect(update.snapshot.riskScore).toBe(4);
    expect(update.snapshot.accountBalance).toBe(50000);
  });

  // ─── snapshot:refresh ───────────────────────────────────────────────────────

  it('responde con "snapshot:refreshing" al emitir snapshot:refresh', async () => {
    const token = buildToken(jwtService, { bid: 'BRK-3', aid: 'ACC-3' });
    client = io(`${WS_URL}/trading`, { auth: { token }, transports: ['websocket'] });
    await waitForEvent(client, 'connected');

    client.emit('snapshot:refresh');
    const refreshing = await waitForEvent(client, 'snapshot:refreshing');
    expect(refreshing).toBeUndefined(); // evento sin payload
  });
});
