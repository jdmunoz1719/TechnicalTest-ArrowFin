export interface AccountWithBroker {
  id: string;
  traderId: string;
  trader: { brokerId: string };
}

export abstract class AuthRepository {
  abstract findAccountByTraderAndAccountIfIsActive(
    traderId: string,
    accountId: string,
  ): Promise<AccountWithBroker | null>;

  abstract findAccountForTokenValidationIfIsActive(
    accountId: string,
    traderId: string,
    brokerId: string,
  ): Promise<{
    id: string;
    traderId: string;
    trader: { brokerId: string };
  } | null>;
}
