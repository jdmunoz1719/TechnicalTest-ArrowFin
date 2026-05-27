import { FillRecord } from '../domain/snapshot.entity';

export interface AccountSummary {
  id: string;
  balance: any;
  status: string;
}

export interface DayFillsQuery {
  accountId: string;
  brokerId: string;
  tradeDate: Date;
}

export abstract class SnapshotRepository {
  abstract findAccountWithTenantCheck(
    accountId: string,
    traderId: string,
    brokerId: string,
  ): Promise<AccountSummary | null>;

  abstract findDayFills(query: DayFillsQuery): Promise<FillRecord[]>;
}
