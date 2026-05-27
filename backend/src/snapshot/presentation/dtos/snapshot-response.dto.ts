import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { TraderSnapshot } from '../../core/domain/snapshot.entity';
import { PnlDto } from './pnl.dto';
import { PositionDto } from './position.dto';

export class SnapshotResponseDto {
  @ApiProperty({
    description: 'Trader unique identifier',
    example: 'T-001',
  })
  @Expose()
  traderId: string;

  @ApiProperty({
    description: 'Account unique identifier',
    example: 'ACC-1001',
  })
  @Expose()
  accountId: string;

  @ApiProperty({
    description: 'Trading date in ISO format',
    example: '2026-05-26',
  })
  @Expose()
  tradeDate: string;

  @ApiProperty({
    description: 'Current account balance',
    example: 52480,
  })
  @Expose()
  accountBalance: number;

  @ApiProperty({
    description: 'Array of open positions',
    type: [PositionDto],
  })
  @Expose()
  @Type(() => PositionDto)
  positions: PositionDto[];

  @ApiProperty({
    description: 'Daily P&L summary',
    type: PnlDto,
  })
  @Expose()
  @Type(() => PnlDto)
  pnl: PnlDto;

  @ApiProperty({
    description: 'Risk score: min(100, |positions_notional| / account_balance * 100)',
    example: 45,
    minimum: 0,
    maximum: 100,
  })
  @Expose()
  riskScore: number;

  static from(snapshot: TraderSnapshot): SnapshotResponseDto {
    const dto = new SnapshotResponseDto();
    dto.traderId = snapshot.traderId;
    dto.accountId = snapshot.accountId;
    dto.tradeDate = snapshot.tradeDate;
    dto.accountBalance = snapshot.accountBalance;
    dto.positions = snapshot.positions as PositionDto[];
    dto.pnl = snapshot.pnl as PnlDto;
    dto.riskScore = snapshot.riskScore;
    return dto;
  }
}
