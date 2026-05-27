import { Expose } from 'class-transformer';

export class FillEventDto {
  @Expose()
  id: string;

  @Expose()
  instrumentSymbol: string;

  @Expose()
  side: 'BUY' | 'SELL';

  @Expose()
  quantity: number;

  @Expose()
  price: number;
}
