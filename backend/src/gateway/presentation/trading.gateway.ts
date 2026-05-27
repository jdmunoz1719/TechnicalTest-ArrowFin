import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { TraderSnapshot } from '../../snapshot/core/domain/snapshot.entity';
import { ConnectedEventDto } from './dtos';

export interface FillEvent {
  fillId: string;
  accountId: string;
  brokerId: string;
  instrumentSymbol: string;
  side: string;
  quantity: number;
  price: number;
}

@WebSocketGateway({
  cors: {
    // In production: restrict to known frontend origins
    // For assessment: open to localhost only
    origin: ['http://localhost:3000'],
    credentials: true,
  },
  namespace: '/trading',
})
export class TradingGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private server: Server;

  private readonly logger = new Logger(TradingGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  /**
   * Tenant isolation happens HERE — at connection time, not at message time.
   * If auth fails, the client is disconnected before it can receive any data.
   *
   * The client is placed into a room named broker:<brokerId>:account:<accountId>.
   * Events are emitted to rooms, so a fill for ACC-1001 never reaches a client
   * authenticated as ACC-1003, even if they're on the same broker.
   */
  async handleConnection(client: Socket) {
    try {
      // Token arrives in socket handshake auth (not a query param — avoids server logs)
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) throw new Error('No token');

      const payload = this.jwtService.verify<{
        sub: string;
        bid: string;
        aid: string;
      }>(token, {
        algorithms: ['HS256'], // lock algorithm — prevents "none" downgrade
        secret: process.env.JWT_SECRET,
      });

      // Store on socket data for later use
      client.data.traderId = payload.sub;
      client.data.brokerId = payload.bid;
      client.data.accountId = payload.aid;

      // Room scoped to both broker AND account — double isolation
      const room = this.buildRoom(payload.bid, payload.aid);
      await client.join(room);

      // Log only identifiers, never PII
      this.logger.log(
        `Client connected | trader=${payload.sub} broker=${payload.bid} account=${payload.aid}`,
      );

      const connectedEvent: ConnectedEventDto = { accountId: payload.aid };
      client.emit('connected', connectedEvent);
    } catch (err) {
      // Any auth failure = immediate disconnect. Client gets no data.
      this.logger.warn(`WS auth failed | socketId=${client.id}`);
      client.emit('error', { message: 'Authentication failed' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data.traderId) {
      this.logger.log(`Client disconnected | trader=${client.data.traderId}`);
    }
  }

  /**
   * Pushes a fill event + updated snapshot to the specific account room.
   * Called by DevToolsService after a new fill is persisted.
   *
   * A fill on ACC-1001 (BRK-ARWP) is emitted ONLY to room:
   *   broker:BRK-ARWP:account:ACC-1001
   * No other client can receive this event, regardless of their broker.
   */
  publishFillUpdate(snapshot: TraderSnapshot, fill: FillEvent) {
    const room = this.buildRoom(snapshot.brokerId, snapshot.accountId);
    this.server.to(room).emit('snapshot:update', {
      fill: {
        id: fill.fillId,
        instrumentSymbol: fill.instrumentSymbol,
        side: fill.side,
        quantity: fill.quantity,
        price: fill.price,
      },
      snapshot: {
        positions: snapshot.positions,
        pnl: snapshot.pnl,
        riskScore: snapshot.riskScore,
        accountBalance: snapshot.accountBalance,
      },
    });
  }

  private buildRoom(brokerId: string, accountId: string): string {
    return `broker:${brokerId}:account:${accountId}`;
  }

  // Explicit message handler — client can request a snapshot refresh
  @SubscribeMessage('snapshot:refresh')
  handleRefresh(@ConnectedSocket() client: Socket) {
    // Emitting back to sender only — no tenant concern here
    client.emit('snapshot:refreshing');
  }
}
