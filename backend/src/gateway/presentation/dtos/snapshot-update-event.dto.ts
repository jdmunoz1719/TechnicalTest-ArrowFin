import { Expose, Type } from 'class-transformer';
import { PositionDto, PnlDto } from '../../../snapshot/presentation/dtos';
import { FillEventDto } from './fill-event.dto';

export class SnapshotUpdateEventDto {
  @Expose()
  @Type(() => FillEventDto)
  fill: FillEventDto;

  @Expose()
  snapshot: {
    positions: PositionDto[];
    pnl: PnlDto;
    riskScore: number;
    accountBalance: number;
  };
}
