import { Expose } from 'class-transformer';

export class PnlDto {
  @Expose()
  realized: number;

  @Expose()
  unrealized: number;

  @Expose()
  totalCommissions: number;

  @Expose()
  net: number;
}
