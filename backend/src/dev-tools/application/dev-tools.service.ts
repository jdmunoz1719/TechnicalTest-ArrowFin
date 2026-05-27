import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SimulateFillResponseDto } from '../presentation/dtos';
import { TradingGateway } from '../../gateway/presentation/trading.gateway';
import { PrismaService } from '../../shared/prisma/prisma.service';
import { SnapshotService } from '../../snapshot/application/snapshot.service';
import { SimulateFillRequestDto } from '../presentation/dtos';

@Injectable()
export class DevToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshotService: SnapshotService,
    private readonly gateway: TradingGateway,
  ) {}

  async simulateFill(
    dto: SimulateFillRequestDto,
    requestingBrokerId: string,
  ): Promise<SimulateFillResponseDto> {
    // Verify account exists and belongs to this broker
    const account = await this.prisma.account.findFirst({
      where: {
        id: dto.accountId,
        trader: { brokerId: requestingBrokerId },
      },
      include: { trader: { select: { id: true, brokerId: true } } },
    });

    if (!account) {
      throw new ForbiddenException('Account not found in this tenant');
    }

    // Verify instrument exists
    const instrument = await this.prisma.instrument.findUnique({
      where: { symbol: dto.instrumentSymbol },
    });
    if (!instrument) {
      throw new NotFoundException(
        `Unknown instrument: ${dto.instrumentSymbol}`,
      );
    }

    // Persist fill
    const fill = await this.prisma.fill.create({
      data: {
        id: `F-SIM-${Date.now()}`,
        accountId: dto.accountId,
        instrumentSymbol: dto.instrumentSymbol,
        side: dto.side,
        quantity: dto.quantity,
        price: dto.price,
        filledAt: new Date(),
        orderId: `ORD-SIM-${Date.now()}`,
        liquidity: 'T',
        commissionUsd: 1.25,
      },
    });

    // Recompute snapshot and publish to account's WS room
    const snapshot = await this.snapshotService.getDailySnapshot({
      traderId: account.trader.id,
      brokerId: account.trader.brokerId,
      accountId: dto.accountId,
    });

    this.gateway.publishFillUpdate(snapshot, {
      fillId: fill.id,
      accountId: dto.accountId,
      brokerId: account.trader.brokerId,
      instrumentSymbol: dto.instrumentSymbol,
      side: dto.side,
      quantity: dto.quantity,
      price: dto.price,
    });

    return {
      fillId: fill.id,
      accountId: dto.accountId,
      instrumentSymbol: dto.instrumentSymbol,
      side: dto.side,
      quantity: dto.quantity,
      price: dto.price,
      filledAt: fill.filledAt.toISOString(),
      message: 'Fill simulated successfully',
    };
  }
}
