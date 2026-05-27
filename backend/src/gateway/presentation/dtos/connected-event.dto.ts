import { Expose } from 'class-transformer';

export class ConnectedEventDto {
  @Expose()
  accountId: string;
}
