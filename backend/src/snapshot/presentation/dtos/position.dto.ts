import { Expose } from 'class-transformer';

export class PositionDto {
  @Expose()
  instrumentSymbol: string;

  @Expose()
  description: string;

  @Expose()
  netQty: number;

  @Expose()
  avgPrice: number;

  @Expose()
  currentMarketPrice: number;

  @Expose()
  unrealizedPnl: number;

  @Expose()
  notional: number;
}
